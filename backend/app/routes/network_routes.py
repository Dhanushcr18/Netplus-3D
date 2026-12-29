import io
import ipaddress
import platform
import random
import re
import socket
import subprocess
import time
from collections import Counter
from datetime import datetime, timedelta, timezone

from flask import Blueprint, Response, current_app, jsonify, request
from sqlalchemy import func
from app.models import (
    db,
    utcnow,
    Device,
    IPAddress,
    TrafficRecord,
    MonitoringRecord,
    NetworkAlert,
    SystemSettings,
)
from app.monitoring.engine import get_local_system_interfaces, ping_host
from app.services.report_service import generate_csv_report, generate_pdf_report
from app.utils.security import token_required, is_valid_ip, calculate_subnet
from app.utils.seed import get_setting, set_setting

network_bp = Blueprint("network", __name__, url_prefix="/api")


# ------------------- TRAFFIC ANALYTICS -------------------
@network_bp.get("/traffic")
@token_required
def get_traffic():
    range_key = (request.args.get("range") or "1h").lower()
    device_id = request.args.get("device_id", type=int)

    deltas = {
        "5m": timedelta(minutes=5),
        "1h": timedelta(hours=1),
        "24h": timedelta(hours=24),
        "7d": timedelta(days=7),
    }
    since = utcnow() - deltas.get(range_key, timedelta(hours=1))

    query = TrafficRecord.query.filter(TrafficRecord.timestamp >= since)
    if device_id:
        query = query.filter(TrafficRecord.device_id == device_id)
    else:
        query = query.filter(TrafficRecord.device_id.is_(None))

    records = query.order_by(TrafficRecord.timestamp.asc()).all()

    total_bytes_sent = sum(r.bytes_sent or 0 for r in records)
    total_bytes_recv = sum(r.bytes_recv or 0 for r in records)
    total_packets_sent = sum(r.packets_sent or 0 for r in records)
    total_packets_recv = sum(r.packets_recv or 0 for r in records)
    peak_up = max((r.upload_kbps for r in records), default=0.0)
    peak_down = max((r.download_kbps for r in records), default=0.0)
    avg_util = round(sum(r.utilization_percent for r in records) / len(records), 2) if records else 0.0
    latest = records[-1] if records else None

    # Per-device consumption breakdown
    by_device = []
    for d in Device.query.all():
        rec = (
            TrafficRecord.query.filter_by(device_id=d.id)
            .order_by(TrafficRecord.timestamp.desc())
            .first()
        )
        if rec:
            by_device.append({
                "device_id": d.id,
                "name": d.name,
                "ip_address": d.ip_address,
                "device_type": d.device_type,
                "upload_kbps": round(rec.upload_kbps, 2),
                "download_kbps": round(rec.download_kbps, 2),
                "total_kbps": round(rec.upload_kbps + rec.download_kbps, 2),
                "utilization_percent": round(rec.utilization_percent, 2),
                "data_source": rec.data_source,
            })
    by_device.sort(key=lambda x: x["total_kbps"], reverse=True)

    # Latency & packet loss time series over the requested window
    mon_query = db.session.query(
        MonitoringRecord.timestamp,
        func.avg(MonitoringRecord.latency_ms).label("avg_lat"),
        func.avg(MonitoringRecord.packet_loss).label("avg_loss"),
    ).filter(MonitoringRecord.timestamp >= since)
    if device_id:
        mon_query = mon_query.filter(MonitoringRecord.device_id == device_id)
    mon_rows = (
        mon_query
        .group_by(MonitoringRecord.timestamp)
        .order_by(MonitoringRecord.timestamp.asc())
        .all()
    )
    latency_packet_loss_series = [
        {
            "timestamp": row.timestamp.isoformat() if row.timestamp else None,
            "avg_latency_ms": round(float(row.avg_lat or 0), 2),
            "avg_packet_loss": round(float(row.avg_loss or 0), 2),
        }
        for row in mon_rows
    ]

    # Per-device current latency & packet loss
    by_device_health = [
        {
            "device_id": d.id,
            "name": d.name,
            "ip_address": d.ip_address,
            "status": d.status,
            "latency_ms": round(d.last_latency_ms, 2) if d.last_latency_ms is not None else 0.0,
            "packet_loss": round(d.last_packet_loss, 2) if d.last_packet_loss is not None else 0.0,
        }
        for d in Device.query.all()
    ]
    by_device_health.sort(key=lambda x: (x["packet_loss"], x["latency_ms"]), reverse=True)

    return jsonify({
        "range": range_key,
        "monitoring_mode": get_setting("monitoring_mode", "simulation"),
        "data_source": latest.data_source if latest else (
            "psutil" if get_setting("monitoring_mode", "simulation") == "live" else "simulated"
        ),
        "summary": {
            "current_upload_kbps": round(latest.upload_kbps, 2) if latest else 0.0,
            "current_download_kbps": round(latest.download_kbps, 2) if latest else 0.0,
            "peak_upload_kbps": round(peak_up, 2),
            "peak_download_kbps": round(peak_down, 2),
            "total_bytes_sent": total_bytes_sent,
            "total_bytes_recv": total_bytes_recv,
            "total_packets_sent": total_packets_sent,
            "total_packets_recv": total_packets_recv,
            "avg_utilization_percent": avg_util,
        },
        "series": [r.to_dict() for r in records],
        "latency_packet_loss_series": latency_packet_loss_series,
        "by_device": by_device,
        "by_device_health": by_device_health,
        "local_interfaces": get_local_system_interfaces(),
    }), 200


# ------------------- IP ADDRESS MANAGEMENT -------------------
@network_bp.get("/ip-management")
@token_required
def list_ips():
    entries = IPAddress.query.order_by(IPAddress.ip_address).all()
    counts = Counter(e.ip_address for e in entries)
    duplicates = [ip for ip, c in counts.items() if c > 1]

    items = []
    subnets: dict[str, list] = {}
    for e in entries:
        try:
            info = calculate_subnet(e.ip_address, e.cidr_prefix)
            net_key = info["cidr"]
        except ValueError:
            info = {}
            net_key = "Unknown"
        item = e.to_dict(
            network_info={
                "network_address": info.get("network_address"),
                "broadcast_address": info.get("broadcast_address"),
                "cidr": info.get("cidr"),
            },
            is_duplicate=counts[e.ip_address] > 1,
        )
        items.append(item)
        subnets.setdefault(net_key, []).append(item)

    subnet_summary = []
    for cidr_key, members in subnets.items():
        if "/" in cidr_key:
            ip_part, prefix_part = cidr_key.split("/")
            calc = calculate_subnet(ip_part, int(prefix_part))
            subnet_summary.append({
                "cidr": cidr_key,
                "network_address": calc["network_address"],
                "broadcast_address": calc["broadcast_address"],
                "subnet_mask": calc["subnet_mask"],
                "total_addresses": calc["total_addresses"],
                "usable_hosts": calc["usable_hosts"],
                "allocated_count": len(members),
                "utilization_percent": round((len(members) / max(1, calc["usable_hosts"])) * 100.0, 2),
            })

    return jsonify({
        "ip_addresses": items,
        "duplicates": duplicates,
        "subnets": subnet_summary,
    }), 200


@network_bp.post("/ip-management")
@token_required
def create_ip():
    data = request.get_json(silent=True) or {}
    ip_val = (data.get("ip_address") or "").strip()
    cidr_prefix = int(data.get("cidr_prefix", 24))
    if not is_valid_ip(ip_val):
        return jsonify({"error": "Invalid IP address"}), 400
    if not (0 <= cidr_prefix <= 32):
        return jsonify({"error": "CIDR prefix must be between 0 and 32 for IPv4"}), 400

    calc = calculate_subnet(ip_val, cidr_prefix)
    entry = IPAddress(
        ip_address=ip_val,
        cidr_prefix=cidr_prefix,
        subnet_mask=data.get("subnet_mask") or calc["subnet_mask"],
        gateway=(data.get("gateway") or "").strip() or None,
        dns_server=(data.get("dns_server") or "8.8.8.8, 1.1.1.1").strip(),
        vlan=(data.get("vlan") or "").strip() or None,
        allocation_status=data.get("allocation_status") or "assigned",
        notes=(data.get("notes") or "").strip() or None,
        device_id=data.get("device_id") or None,
    )
    db.session.add(entry)
    db.session.commit()

    is_dup = IPAddress.query.filter_by(ip_address=ip_val).count() > 1
    return jsonify({
        "ip_entry": entry.to_dict(is_duplicate=is_dup),
        "duplicate_detected": is_dup,
        "message": "IP entry added" + (" (WARNING: duplicate IP detected)" if is_dup else ""),
    }), 201


@network_bp.delete("/ip-management/<int:entry_id>")
@token_required
def delete_ip(entry_id: int):
    entry = IPAddress.query.get_or_404(entry_id)
    db.session.delete(entry)
    db.session.commit()
    return jsonify({"message": "IP entry deleted"}), 200


@network_bp.post("/ip-management/subnet-calc")
@token_required
def subnet_calculator():
    data = request.get_json(silent=True) or {}
    ip_val = (data.get("ip_address") or "").strip()
    cidr_val = data.get("cidr_prefix")
    if "/" in ip_val and cidr_val is None:
        ip_val, cidr_part = ip_val.split("/", 1)
        cidr_val = int(cidr_part)
    if not is_valid_ip(ip_val):
        return jsonify({"error": "Invalid IP address"}), 400
    try:
        prefix = int(cidr_val if cidr_val is not None else 24)
        max_prefix = 128 if ":" in ip_val else 32
        if not (0 <= prefix <= max_prefix):
            return jsonify({"error": f"CIDR prefix must be between 0 and {max_prefix}"}), 400
        return jsonify(calculate_subnet(ip_val, prefix)), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


# ------------------- ALERTS -------------------
@network_bp.get("/alerts")
@token_required
def list_alerts():
    severity = (request.args.get("severity") or "").strip().lower()
    status = (request.args.get("status") or "").strip().lower()
    query = NetworkAlert.query
    if severity and severity != "all":
        query = query.filter(NetworkAlert.severity == severity)
    if status and status != "all":
        query = query.filter(NetworkAlert.status == status)
    alerts = query.order_by(NetworkAlert.created_at.desc()).limit(150).all()
    return jsonify({
        "alerts": [a.to_dict() for a in alerts],
        "counts": {
            "active": NetworkAlert.query.filter_by(status="active").count(),
            "acknowledged": NetworkAlert.query.filter_by(status="acknowledged").count(),
            "resolved": NetworkAlert.query.filter_by(status="resolved").count(),
            "critical": NetworkAlert.query.filter_by(status="active", severity="critical").count(),
        },
    }), 200


@network_bp.put("/alerts/<int:alert_id>/acknowledge")
@token_required
def acknowledge_alert(alert_id: int):
    alert = NetworkAlert.query.get_or_404(alert_id)
    alert.status = "acknowledged"
    alert.acknowledged_at = utcnow()
    alert.acknowledged_by = request.current_admin.username
    db.session.commit()
    return jsonify({"alert": alert.to_dict(), "message": "Alert acknowledged"}), 200


@network_bp.put("/alerts/<int:alert_id>/resolve")
@token_required
def resolve_alert(alert_id: int):
    alert = NetworkAlert.query.get_or_404(alert_id)
    alert.status = "resolved"
    alert.resolved_at = utcnow()
    db.session.commit()
    return jsonify({"alert": alert.to_dict(), "message": "Alert resolved"}), 200


def _infer_packet_loss_reason(device, mode: str, loss_warn: float, lat_warn: float) -> str:
    loss = device.last_packet_loss
    lat = device.last_latency_ms
    if loss is None:
        return "No data"
    if mode == "live":
        if device.status == "offline" or loss >= 100.0:
            return "ICMP timeout (host unreachable or firewall)"
        if loss >= loss_warn:
            return "Possible congestion, faulty link, or Wi-Fi interference"
        if loss > 0:
            return "Minor transient jitter or wireless interference"
        return "None"

    # Simulation mode
    if device.status == "offline" or loss >= 100.0:
        return "Simulated packet timeout (non-critical device)"
    if device.ip_address == "192.168.1.102" and (loss >= 1.5 or (lat is not None and lat >= lat_warn)):
        return "Simulated degraded link (demo congestion scenario)"
    if loss >= loss_warn:
        return "Simulated congestion / elevated packet loss"
    if lat is not None and lat >= lat_warn:
        return "Simulated latency spike / queue jitter"
    if loss > 0:
        return "Normal baseline jitter (simulated)"
    return "None"


# ------------------- REPORTS -------------------
def _build_report_payload(start_str: str | None, end_str: str | None) -> dict:
    now = utcnow()
    try:
        start_dt = datetime.fromisoformat(start_str).replace(tzinfo=timezone.utc) if start_str else now - timedelta(days=7)
    except ValueError:
        start_dt = now - timedelta(days=7)
    try:
        end_dt = datetime.fromisoformat(end_str).replace(tzinfo=timezone.utc) + timedelta(days=1) if end_str else now
    except ValueError:
        end_dt = now

    devices = Device.query.all()
    alerts = (
        NetworkAlert.query.filter(NetworkAlert.created_at >= start_dt, NetworkAlert.created_at <= end_dt)
        .order_by(NetworkAlert.created_at.desc())
        .all()
    )
    traffic = (
        TrafficRecord.query.filter(
            TrafficRecord.device_id.is_(None),
            TrafficRecord.timestamp >= start_dt,
            TrafficRecord.timestamp <= end_dt,
        )
        .order_by(TrafficRecord.timestamp.asc())
        .all()
    )
    mon_records = (
        MonitoringRecord.query.filter(
            MonitoringRecord.timestamp >= start_dt,
            MonitoringRecord.timestamp <= end_dt,
        )
        .order_by(MonitoringRecord.timestamp.asc())
        .all()
    )

    total = len(devices)
    online = sum(1 for d in devices if d.status in ("online", "warning"))
    offline = sum(1 for d in devices if d.status == "offline")
    lats = [m.latency_ms for m in mon_records if m.latency_ms is not None]
    avg_lat = round(sum(lats) / len(lats), 2) if lats else 0.0
    avg_up = round(sum(t.upload_kbps for t in traffic) / len(traffic), 2) if traffic else 0.0
    avg_down = round(sum(t.download_kbps for t in traffic) / len(traffic), 2) if traffic else 0.0

    mode = get_setting("monitoring_mode", "simulation").lower()
    loss_warn = float(get_setting("packet_loss_warning_pct", "5"))
    lat_warn = float(get_setting("latency_warning_ms", "80"))
    device_dicts = []
    for d in devices:
        item = d.to_dict()
        item["packet_loss_reason"] = _infer_packet_loss_reason(d, mode, loss_warn, lat_warn)
        device_dicts.append(item)

    return {
        "generated_at": now.isoformat(),
        "monitoring_mode": mode,
        "start_date": start_dt.strftime("%Y-%m-%d"),
        "end_date": end_dt.strftime("%Y-%m-%d"),
        "summary": {
            "total_devices": total,
            "online_devices": online,
            "offline_devices": offline,
            "availability_percent": round((online / total) * 100.0, 1) if total else 0.0,
            "avg_latency_ms": avg_lat,
            "avg_upload_kbps": avg_up,
            "avg_download_kbps": avg_down,
            "total_alerts": len(alerts),
        },
        "devices": device_dicts,
        "offline_devices": [d for d in device_dicts if d["status"] == "offline"],
        "alerts": [a.to_dict() for a in alerts],
        "traffic_history": [t.to_dict() for t in traffic[-40:]],
    }


@network_bp.get("/reports")
@token_required
def get_report():
    start_str = request.args.get("start")
    end_str = request.args.get("end")
    fmt = (request.args.get("format") or "json").lower()
    data = _build_report_payload(start_str, end_str)

    if fmt == "csv":
        csv_text = generate_csv_report(data)
        return Response(
            csv_text,
            mimetype="text/csv",
            headers={"Content-Disposition": "attachment; filename=campus-network-report.csv"},
        )
    if fmt == "pdf":
        pdf_bytes = generate_pdf_report(data)
        return Response(
            pdf_bytes,
            mimetype="application/pdf",
            headers={"Content-Disposition": "attachment; filename=campus-network-report.pdf"},
        )
    return jsonify(data), 200


# ------------------- SETTINGS -------------------
@network_bp.get("/settings")
@token_required
def get_all_settings():
    rows = SystemSettings.query.order_by(SystemSettings.key).all()
    settings_map = {r.key: r.value for r in rows}
    # Never return SNMP community strings or secrets
    return jsonify({
        "settings": settings_map,
        "details": [r.to_dict() for r in rows],
    }), 200


@network_bp.put("/settings")
@token_required
def update_settings():
    data = request.get_json(silent=True) or {}
    allowed_keys = {
        "monitoring_mode",
        "polling_interval_seconds",
        "latency_warning_ms",
        "latency_critical_ms",
        "packet_loss_warning_pct",
        "bandwidth_warning_pct",
        "snmp_enabled_global",
        "snmp_version",
        "snmp_port",
        "authorized_discovery_subnet",
        "campus_name",
        "retention_hours",
    }
    updated = {}
    for k, v in data.items():
        if k not in allowed_keys:
            continue
        if k == "monitoring_mode" and str(v).lower() not in ("simulation", "live"):
            return jsonify({"error": "monitoring_mode must be 'simulation' or 'live'"}), 400
        if k == "authorized_discovery_subnet" and str(v).strip():
            try:
                ipaddress.ip_network(str(v).strip(), strict=False)
            except ValueError:
                return jsonify({"error": "authorized_discovery_subnet must be a valid CIDR block"}), 400
        if k == "polling_interval_seconds":
            try:
                iv = int(v)
                if iv < 3 or iv > 3600:
                    return jsonify({"error": "polling_interval_seconds must be between 3 and 3600"}), 400
            except ValueError:
                return jsonify({"error": "polling_interval_seconds must be an integer"}), 400
        set_setting(k, str(v))
        updated[k] = str(v)

    return jsonify({"message": "Settings updated successfully", "updated": updated}), 200


# ------------------- ADVANCED DIAGNOSTICS -------------------
@network_bp.post("/diagnostics/tcp-udp")
@token_required
def tcp_udp_demo():
    """Real loopback TCP vs UDP micro-benchmark demonstrating transport-layer differences."""
    packets = min(100, max(10, int((request.get_json(silent=True) or {}).get("packets", 40))))
    payload = b"CAMPUS-NET-BENCH" * 8  # 128 bytes

    # TCP loopback test
    tcp_start = time.perf_counter()
    tcp_ok = 0
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", 0))
    port = server.getsockname()[1]
    server.listen(1)
    client = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    client.settimeout(2)
    client.connect(("127.0.0.1", port))
    conn, _ = server.accept()
    conn.settimeout(2)
    for _ in range(packets):
        client.sendall(payload)
        data = conn.recv(len(payload))
        if len(data) == len(payload):
            tcp_ok += 1
    tcp_elapsed_ms = (time.perf_counter() - tcp_start) * 1000.0
    conn.close()
    client.close()
    server.close()

    # UDP loopback test
    udp_start = time.perf_counter()
    udp_ok = 0
    u_srv = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    u_srv.bind(("127.0.0.1", 0))
    u_srv.settimeout(0.5)
    u_port = u_srv.getsockname()[1]
    u_cli = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    for _ in range(packets):
        u_cli.sendto(payload, ("127.0.0.1", u_port))
        try:
            data, _ = u_srv.recvfrom(2048)
            if len(data) == len(payload):
                udp_ok += 1
        except socket.timeout:
            pass
    udp_elapsed_ms = (time.perf_counter() - udp_start) * 1000.0
    u_cli.close()
    u_srv.close()

    return jsonify({
        "target": "127.0.0.1 (local loopback)",
        "packets_sent": packets,
        "payload_bytes": len(payload),
        "tcp": {
            "delivered": tcp_ok,
            "loss_percent": round(((packets - tcp_ok) / packets) * 100.0, 2),
            "elapsed_ms": round(tcp_elapsed_ms, 2),
            "header_bytes": 20,
            "connection_oriented": True,
        },
        "udp": {
            "delivered": udp_ok,
            "loss_percent": round(((packets - udp_ok) / packets) * 100.0, 2),
            "elapsed_ms": round(udp_elapsed_ms, 2),
            "header_bytes": 8,
            "connection_oriented": False,
        },
    }), 200


@network_bp.post("/diagnostics/traceroute")
@token_required
def traceroute():
    data = request.get_json(silent=True) or {}
    target = (data.get("target") or "127.0.0.1").strip()
    if not is_valid_ip(target):
        return jsonify({"error": "Provide a valid IP address for traceroute"}), 400
    is_win = platform.system().lower() == "windows"
    cmd = ["tracert", "-d", "-h", "10", "-w", "800", target] if is_win else ["traceroute", "-n", "-m", "10", "-w", "1", target]
    try:
        completed = subprocess.run(cmd, capture_output=True, text=True, timeout=12, check=False)
        lines = [ln.strip() for ln in (completed.stdout or "").splitlines() if ln.strip()]
        hops = []
        for ln in lines:
            m = re.match(r"^(\d+)\s+(.*)$", ln)
            if m:
                hops.append({"hop": int(m.group(1)), "detail": m.group(2)})
        return jsonify({"target": target, "hops": hops, "raw_lines": lines[:20]}), 200
    except Exception as exc:
        return jsonify({"target": target, "hops": [], "error": f"Traceroute unavailable: {exc}"}), 200


@network_bp.post("/diagnostics/discover")
@token_required
def discover_authorized_subnet():
    """Restricted discovery: ONLY runs against the explicitly configured authorized subnet."""
    configured = get_setting("authorized_discovery_subnet", "").strip()
    if not configured:
        return jsonify({
            "error": "Authorized discovery subnet is not configured. Set it in Settings before running discovery.",
        }), 403
    try:
        net = ipaddress.ip_network(configured, strict=False)
    except ValueError:
        return jsonify({"error": "Configured authorized_discovery_subnet is invalid"}), 400

    hosts = list(net.hosts())[:12]  # Safe small cap for demo responsiveness
    discovered = []
    for ip_obj in hosts:
        ip_str = str(ip_obj)
        reachable, lat_ms, loss_pct, _ = ping_host(ip_str, timeout_sec=1)
        if reachable:
            discovered.append({
                "ip_address": ip_str,
                "latency_ms": round(lat_ms, 2) if lat_ms is not None else None,
                "packet_loss": loss_pct,
                "already_managed": Device.query.filter_by(ip_address=ip_str).first() is not None,
            })
    return jsonify({
        "authorized_subnet": str(net),
        "scanned_hosts": len(hosts),
        "discovered": discovered,
    }), 200
