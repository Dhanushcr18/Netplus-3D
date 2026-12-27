from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Admin(db.Model):
    __tablename__ = "admins"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    full_name = db.Column(db.String(120), default="Campus Network Admin")
    role = db.Column(db.String(32), default="administrator")
    password_hash = db.Column(db.String(256), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    last_login_at = db.Column(db.DateTime(timezone=True), nullable=True)

    def set_password(self, raw_password: str) -> None:
        self.password_hash = generate_password_hash(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password_hash(self.password_hash, raw_password)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
        }


class Device(db.Model):
    __tablename__ = "devices"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    hostname = db.Column(db.String(120), nullable=False)
    ip_address = db.Column(db.String(45), nullable=False, index=True)
    mac_address = db.Column(db.String(32), nullable=True)
    device_type = db.Column(db.String(32), nullable=False, default="Other")
    location = db.Column(db.String(120), default="Main Campus")
    department = db.Column(db.String(120), default="IT Infrastructure")
    connection_method = db.Column(db.String(32), default="Ethernet")
    status = db.Column(db.String(24), default="unknown", index=True)  # online, offline, warning, unknown
    snmp_enabled = db.Column(db.Boolean, default=False)
    snmp_host = db.Column(db.String(64), nullable=True)
    snmp_port = db.Column(db.Integer, default=161)
    is_critical = db.Column(db.Boolean, default=False)
    is_simulated = db.Column(db.Boolean, default=True)
    description = db.Column(db.Text, nullable=True)
    vendor = db.Column(db.String(80), nullable=True)
    os_info = db.Column(db.String(120), nullable=True)
    last_latency_ms = db.Column(db.Float, nullable=True)
    last_packet_loss = db.Column(db.Float, nullable=True)
    last_cpu_percent = db.Column(db.Float, nullable=True)
    last_memory_percent = db.Column(db.Float, nullable=True)
    consecutive_failures = db.Column(db.Integer, default=0)
    last_seen = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    interfaces = db.relationship("NetworkInterface", backref="device", cascade="all, delete-orphan", lazy=True)
    ip_entries = db.relationship("IPAddress", backref="device", lazy=True)
    traffic_records = db.relationship("TrafficRecord", backref="device", cascade="all, delete-orphan", lazy=True)
    monitoring_records = db.relationship("MonitoringRecord", backref="device", cascade="all, delete-orphan", lazy=True)
    alerts = db.relationship("NetworkAlert", backref="device", cascade="all, delete-orphan", lazy=True)
    topology_nodes = db.relationship("TopologyNode", backref="device", cascade="all, delete-orphan", lazy=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "hostname": self.hostname,
            "ip_address": self.ip_address,
            "mac_address": self.mac_address,
            "device_type": self.device_type,
            "location": self.location,
            "department": self.department,
            "connection_method": self.connection_method,
            "status": self.status,
            "snmp_enabled": self.snmp_enabled,
            "snmp_host": self.snmp_host,
            "snmp_port": self.snmp_port,
            "is_critical": self.is_critical,
            "is_simulated": self.is_simulated,
            "description": self.description,
            "vendor": self.vendor,
            "os_info": self.os_info,
            "last_latency_ms": round(self.last_latency_ms, 2) if self.last_latency_ms is not None else None,
            "last_packet_loss": round(self.last_packet_loss, 2) if self.last_packet_loss is not None else None,
            "last_cpu_percent": round(self.last_cpu_percent, 1) if self.last_cpu_percent is not None else None,
            "last_memory_percent": round(self.last_memory_percent, 1) if self.last_memory_percent is not None else None,
            "consecutive_failures": self.consecutive_failures,
            "last_seen": self.last_seen.isoformat() if self.last_seen else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class IPAddress(db.Model):
    __tablename__ = "ip_addresses"

    id = db.Column(db.Integer, primary_key=True)
    ip_address = db.Column(db.String(45), nullable=False, index=True)
    cidr_prefix = db.Column(db.Integer, nullable=False, default=24)
    subnet_mask = db.Column(db.String(45), nullable=False, default="255.255.255.0")
    gateway = db.Column(db.String(45), nullable=True)
    dns_server = db.Column(db.String(120), default="8.8.8.8, 1.1.1.1")
    vlan = db.Column(db.String(32), nullable=True)
    allocation_status = db.Column(db.String(24), default="assigned")  # assigned, reserved, available, conflict
    notes = db.Column(db.Text, nullable=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self, network_info: dict | None = None, is_duplicate: bool = False) -> dict:
        data = {
            "id": self.id,
            "ip_address": self.ip_address,
            "cidr_prefix": self.cidr_prefix,
            "subnet_mask": self.subnet_mask,
            "gateway": self.gateway,
            "dns_server": self.dns_server,
            "vlan": self.vlan,
            "allocation_status": "conflict" if is_duplicate else self.allocation_status,
            "is_duplicate": is_duplicate,
            "notes": self.notes,
            "device_id": self.device_id,
            "device_name": self.device.name if self.device else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if network_info:
            data.update(network_info)
        return data


class NetworkInterface(db.Model):
    __tablename__ = "network_interfaces"

    id = db.Column(db.Integer, primary_key=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False)
    mac_address = db.Column(db.String(32), nullable=True)
    ip_address = db.Column(db.String(45), nullable=True)
    speed_mbps = db.Column(db.Float, nullable=True)
    status = db.Column(db.String(24), default="up")  # up, down, unknown
    rx_bytes = db.Column(db.BigInteger, default=0)
    tx_bytes = db.Column(db.BigInteger, default=0)
    source = db.Column(db.String(24), default="simulated")  # psutil, snmp, simulated
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "device_id": self.device_id,
            "name": self.name,
            "mac_address": self.mac_address,
            "ip_address": self.ip_address,
            "speed_mbps": self.speed_mbps,
            "status": self.status,
            "rx_bytes": self.rx_bytes,
            "tx_bytes": self.tx_bytes,
            "source": self.source,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class TrafficRecord(db.Model):
    __tablename__ = "traffic_records"

    id = db.Column(db.Integer, primary_key=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id", ondelete="CASCADE"), nullable=True, index=True)
    interface_name = db.Column(db.String(80), default="aggregate")
    upload_kbps = db.Column(db.Float, nullable=False, default=0.0)
    download_kbps = db.Column(db.Float, nullable=False, default=0.0)
    bytes_sent = db.Column(db.BigInteger, default=0)
    bytes_recv = db.Column(db.BigInteger, default=0)
    packets_sent = db.Column(db.BigInteger, default=0)
    packets_recv = db.Column(db.BigInteger, default=0)
    utilization_percent = db.Column(db.Float, default=0.0)
    data_source = db.Column(db.String(24), default="simulated", index=True)  # simulated, psutil, snmp
    timestamp = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "device_id": self.device_id,
            "device_name": self.device.name if self.device else "Campus Aggregate",
            "interface_name": self.interface_name,
            "upload_kbps": round(self.upload_kbps, 2),
            "download_kbps": round(self.download_kbps, 2),
            "bytes_sent": self.bytes_sent,
            "bytes_recv": self.bytes_recv,
            "packets_sent": self.packets_sent,
            "packets_recv": self.packets_recv,
            "utilization_percent": round(self.utilization_percent, 2),
            "data_source": self.data_source,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }


class MonitoringRecord(db.Model):
    __tablename__ = "monitoring_records"

    id = db.Column(db.Integer, primary_key=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False, index=True)
    status = db.Column(db.String(24), nullable=False)  # online, offline, warning, unknown
    latency_ms = db.Column(db.Float, nullable=True)
    packet_loss = db.Column(db.Float, nullable=True)
    cpu_percent = db.Column(db.Float, nullable=True)
    memory_percent = db.Column(db.Float, nullable=True)
    check_method = db.Column(db.String(24), default="simulated")  # simulated, icmp, snmp
    error_message = db.Column(db.String(255), nullable=True)
    timestamp = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "device_id": self.device_id,
            "status": self.status,
            "latency_ms": round(self.latency_ms, 2) if self.latency_ms is not None else None,
            "packet_loss": round(self.packet_loss, 2) if self.packet_loss is not None else None,
            "cpu_percent": round(self.cpu_percent, 1) if self.cpu_percent is not None else None,
            "memory_percent": round(self.memory_percent, 1) if self.memory_percent is not None else None,
            "check_method": self.check_method,
            "error_message": self.error_message,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }


class NetworkAlert(db.Model):
    __tablename__ = "network_alerts"

    id = db.Column(db.Integer, primary_key=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id", ondelete="CASCADE"), nullable=True, index=True)
    alert_key = db.Column(db.String(120), nullable=False, index=True)
    title = db.Column(db.String(160), nullable=False)
    severity = db.Column(db.String(24), nullable=False, default="warning")  # critical, warning, info
    category = db.Column(db.String(48), default="availability")
    description = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(24), default="active", index=True)  # active, acknowledged, resolved
    is_simulated = db.Column(db.Boolean, default=False)
    acknowledged_at = db.Column(db.DateTime(timezone=True), nullable=True)
    acknowledged_by = db.Column(db.String(64), nullable=True)
    resolved_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "device_id": self.device_id,
            "device_name": self.device.name if self.device else "Campus Network",
            "device_ip": self.device.ip_address if self.device else None,
            "alert_key": self.alert_key,
            "title": self.title,
            "severity": self.severity,
            "category": self.category,
            "description": self.description,
            "status": self.status,
            "acknowledged": self.status in ("acknowledged", "resolved"),
            "acknowledged_at": self.acknowledged_at.isoformat() if self.acknowledged_at else None,
            "acknowledged_by": self.acknowledged_by,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
            "is_simulated": self.is_simulated,
            "timestamp": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class TopologyNode(db.Model):
    __tablename__ = "topology_nodes"

    id = db.Column(db.Integer, primary_key=True)
    node_key = db.Column(db.String(64), unique=True, nullable=False, index=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id", ondelete="SET NULL"), nullable=True)
    label = db.Column(db.String(120), nullable=False)
    node_type = db.Column(db.String(32), default="device")
    ip_address = db.Column(db.String(45), nullable=True)
    position_x = db.Column(db.Float, nullable=False, default=100.0)
    position_y = db.Column(db.Float, nullable=False, default=100.0)
    layer = db.Column(db.String(32), default="access")  # internet, core, distribution, access, server
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self) -> dict:
        device = self.device
        return {
            "id": self.node_key,
            "db_id": self.id,
            "device_id": self.device_id,
            "type": "campusNode",
            "position": {"x": self.position_x, "y": self.position_y},
            "data": {
                "label": self.label,
                "nodeType": self.node_type,
                "ipAddress": device.ip_address if device else self.ip_address,
                "status": device.status if device else "online",
                "latencyMs": round(device.last_latency_ms, 2) if (device and device.last_latency_ms is not None) else None,
                "deviceType": device.device_type if device else self.node_type,
                "location": device.location if device else "WAN Edge",
                "layer": self.layer,
                "isSimulated": device.is_simulated if device else True,
            },
        }


class TopologyConnection(db.Model):
    __tablename__ = "topology_connections"

    id = db.Column(db.Integer, primary_key=True)
    edge_key = db.Column(db.String(128), unique=True, nullable=False, index=True)
    source_node_key = db.Column(db.String(64), nullable=False)
    target_node_key = db.Column(db.String(64), nullable=False)
    link_type = db.Column(db.String(32), default="ethernet")  # fiber, ethernet, wireless, wan
    bandwidth_mbps = db.Column(db.Float, default=1000.0)
    label = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self, node_status_map: dict | None = None) -> dict:
        src_status = (node_status_map or {}).get(self.source_node_key, "online")
        tgt_status = (node_status_map or {}).get(self.target_node_key, "online")
        link_status = "offline" if "offline" in (src_status, tgt_status) else ("warning" if "warning" in (src_status, tgt_status) else "online")
        return {
            "id": self.edge_key,
            "db_id": self.id,
            "source": self.source_node_key,
            "target": self.target_node_key,
            "label": self.label or f"{int(self.bandwidth_mbps)} Mbps",
            "animated": link_status == "online",
            "data": {
                "linkType": self.link_type,
                "bandwidthMbps": self.bandwidth_mbps,
                "status": link_status,
            },
        }


class SystemSettings(db.Model):
    __tablename__ = "system_settings"

    id = db.Column(db.Integer, primary_key=True)
    key = db.Column(db.String(64), unique=True, nullable=False, index=True)
    value = db.Column(db.Text, nullable=False)
    description = db.Column(db.String(255), nullable=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self) -> dict:
        return {
            "key": self.key,
            "value": self.value,
            "description": self.description,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
