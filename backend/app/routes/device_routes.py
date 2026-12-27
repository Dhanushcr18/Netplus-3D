from flask import Blueprint, jsonify, request
from app.models import db, Device, MonitoringRecord, TrafficRecord, NetworkInterface, TopologyNode
from app.monitoring.engine import ping_host
from app.utils.security import token_required, is_valid_ip, is_valid_mac
from app.utils.seed import get_setting

devices_bp = Blueprint("devices", __name__, url_prefix="/api/devices")

ALLOWED_TYPES = {"Router", "Switch", "Server", "Desktop", "Laptop", "Printer", "Access Point", "Other"}


@devices_bp.get("")
@token_required
def list_devices():
    search = (request.args.get("search") or "").strip().lower()
    device_type = (request.args.get("type") or "").strip()
    status = (request.args.get("status") or "").strip().lower()
    department = (request.args.get("department") or "").strip()

    query = Device.query
    if device_type and device_type != "All":
        query = query.filter(Device.device_type == device_type)
    if status and status != "all":
        query = query.filter(Device.status == status)
    if department and department != "All":
        query = query.filter(Device.department == department)

    devices = query.order_by(Device.device_type, Device.name).all()
    if search:
        devices = [
            d for d in devices
            if search in d.name.lower()
            or search in d.hostname.lower()
            or search in d.ip_address.lower()
            or search in (d.mac_address or "").lower()
            or search in (d.location or "").lower()
            or search in (d.department or "").lower()
        ]
    return jsonify({
        "devices": [d.to_dict() for d in devices],
        "count": len(devices),
    }), 200


@devices_bp.get("/<int:device_id>")
@token_required
def get_device(device_id: int):
    device = Device.query.get_or_404(device_id)
    history = (
        MonitoringRecord.query.filter_by(device_id=device.id)
        .order_by(MonitoringRecord.timestamp.desc())
        .limit(30)
        .all()
    )
    history.reverse()
    traffic = (
        TrafficRecord.query.filter_by(device_id=device.id)
        .order_by(TrafficRecord.timestamp.desc())
        .limit(30)
        .all()
    )
    traffic.reverse()
    interfaces = [i.to_dict() for i in NetworkInterface.query.filter_by(device_id=device.id).all()]
    return jsonify({
        "device": device.to_dict(),
        "interfaces": interfaces,
        "monitoring_history": [h.to_dict() for h in history],
        "traffic_history": [t.to_dict() for t in traffic],
    }), 200


@devices_bp.post("")
@token_required
def create_device():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    hostname = (data.get("hostname") or name.lower().replace(" ", "-")).strip()
    ip_address = (data.get("ip_address") or "").strip()
    mac_address = (data.get("mac_address") or "").strip() or None
    device_type = data.get("device_type") or "Other"

    if not name:
        return jsonify({"error": "Device name is required"}), 400
    if not ip_address or not is_valid_ip(ip_address):
        return jsonify({"error": "A valid IPv4/IPv6 address is required"}), 400
    if not is_valid_mac(mac_address):
        return jsonify({"error": "Invalid MAC address format (expected AA:BB:CC:DD:EE:FF)"}), 400
    if device_type not in ALLOWED_TYPES:
        return jsonify({"error": f"Invalid device type. Allowed: {', '.join(sorted(ALLOWED_TYPES))}"}), 400

    mode = get_setting("monitoring_mode", "simulation")
    device = Device(
        name=name,
        hostname=hostname,
        ip_address=ip_address,
        mac_address=mac_address,
        device_type=device_type,
        location=(data.get("location") or "Main Campus").strip(),
        department=(data.get("department") or "IT Infrastructure").strip(),
        connection_method=(data.get("connection_method") or "Ethernet").strip(),
        status=data.get("status") if data.get("status") in ("online", "offline", "warning", "unknown") else "unknown",
        snmp_enabled=bool(data.get("snmp_enabled", False)),
        snmp_host=(data.get("snmp_host") or ip_address).strip() if data.get("snmp_enabled") else None,
        snmp_port=int(data.get("snmp_port", 161)),
        is_critical=bool(data.get("is_critical", device_type in ("Router", "Server", "Switch"))),
        is_simulated=(mode == "simulation"),
        vendor=(data.get("vendor") or "").strip() or None,
        os_info=(data.get("os_info") or "").strip() or None,
        description=(data.get("description") or "").strip() or None,
    )
    db.session.add(device)
    db.session.commit()

    # Optionally add to topology
    if data.get("add_to_topology", True):
        node = TopologyNode(
            node_key=f"node-dev-{device.id}",
            device_id=device.id,
            label=device.name,
            node_type=device.device_type,
            ip_address=device.ip_address,
            position_x=float(data.get("position_x", 520)),
            position_y=float(data.get("position_y", 560)),
            layer="access",
        )
        db.session.add(node)
        db.session.commit()

    return jsonify({"device": device.to_dict(), "message": "Device added successfully"}), 201


@devices_bp.put("/<int:device_id>")
@token_required
def update_device(device_id: int):
    device = Device.query.get_or_404(device_id)
    data = request.get_json(silent=True) or {}

    if "ip_address" in data:
        ip_val = (data["ip_address"] or "").strip()
        if not is_valid_ip(ip_val):
            return jsonify({"error": "Invalid IP address"}), 400
        device.ip_address = ip_val

    if "mac_address" in data:
        mac_val = (data["mac_address"] or "").strip() or None
        if not is_valid_mac(mac_val):
            return jsonify({"error": "Invalid MAC address format"}), 400
        device.mac_address = mac_val

    if "device_type" in data:
        if data["device_type"] not in ALLOWED_TYPES:
            return jsonify({"error": "Invalid device type"}), 400
        device.device_type = data["device_type"]

    for field in ("name", "hostname", "location", "department", "connection_method", "vendor", "os_info", "description", "snmp_host"):
        if field in data:
            setattr(device, field, (data[field] or "").strip() if isinstance(data[field], str) else data[field])

    for bool_field in ("snmp_enabled", "is_critical"):
        if bool_field in data:
            setattr(device, bool_field, bool(data[bool_field]))

    if "snmp_port" in data:
        device.snmp_port = int(data["snmp_port"])

    # Sync topology node label/ip if present
    for node in device.topology_nodes:
        node.label = device.name
        node.ip_address = device.ip_address
        node.node_type = device.device_type

    db.session.commit()
    return jsonify({"device": device.to_dict(), "message": "Device updated successfully"}), 200


@devices_bp.delete("/<int:device_id>")
@token_required
def delete_device(device_id: int):
    device = Device.query.get_or_404(device_id)
    db.session.delete(device)
    db.session.commit()
    return jsonify({"message": "Device deleted successfully"}), 200


@devices_bp.post("/<int:device_id>/ping")
@token_required
def ping_device(device_id: int):
    device = Device.query.get_or_404(device_id)
    reachable, latency_ms, packet_loss, error = ping_host(device.ip_address)
    return jsonify({
        "device_id": device.id,
        "ip_address": device.ip_address,
        "reachable": reachable,
        "latency_ms": round(latency_ms, 2) if latency_ms is not None else None,
        "packet_loss": packet_loss,
        "error": error,
        "method": "icmp",
    }), 200
