from datetime import timedelta
import random
from flask import current_app
from app.models import (
    db,
    utcnow,
    Admin,
    Device,
    IPAddress,
    NetworkInterface,
    TrafficRecord,
    MonitoringRecord,
    NetworkAlert,
    TopologyNode,
    TopologyConnection,
    SystemSettings,
)


DEFAULT_SETTINGS = {
    "monitoring_mode": ("simulation", "Active mode: simulation or live"),
    "polling_interval_seconds": ("10", "Background polling interval in seconds"),
    "latency_warning_ms": ("80", "Latency threshold (ms) for warning alerts"),
    "latency_critical_ms": ("200", "Latency threshold (ms) for critical alerts"),
    "packet_loss_warning_pct": ("5", "Packet loss (%) threshold for warning alerts"),
    "bandwidth_warning_pct": ("80", "Bandwidth utilization (%) threshold for congestion alerts"),
    "snmp_enabled_global": ("false", "Enable read-only SNMP polling when configured"),
    "snmp_version": ("2c", "Default SNMP protocol version"),
    "snmp_port": ("161", "Default SNMP UDP port"),
    "authorized_discovery_subnet": ("", "Explicitly authorized CIDR subnet for discovery (empty = disabled)"),
    "campus_name": ("Smart Campus Network", "Campus network display name"),
    "retention_hours": ("168", "Metrics retention window in hours"),
}


def get_setting(key: str, default: str = "") -> str:
    row = SystemSettings.query.filter_by(key=key).first()
    return row.value if row else default


def set_setting(key: str, value: str, description: str | None = None) -> SystemSettings:
    row = SystemSettings.query.filter_by(key=key).first()
    if row:
        row.value = str(value)
        if description:
            row.description = description
    else:
        row = SystemSettings(key=key, value=str(value), description=description or "")
        db.session.add(row)
    db.session.commit()
    return row


def seed_database() -> None:
    # 1. Seed system settings
    for key, (val, desc) in DEFAULT_SETTINGS.items():
        if not SystemSettings.query.filter_by(key=key).first():
            default_val = val
            if key == "monitoring_mode":
                default_val = current_app.config["MONITORING_MODE"]
            elif key == "polling_interval_seconds":
                default_val = str(current_app.config["MONITORING_INTERVAL_SECONDS"])
            elif key == "authorized_discovery_subnet":
                default_val = current_app.config["AUTHORIZED_DISCOVERY_SUBNET"]
            db.session.add(SystemSettings(key=key, value=default_val, description=desc))
    db.session.commit()

    # 2. Seed default admin account
    if not Admin.query.first():
        admin = Admin(
            username=current_app.config["DEFAULT_ADMIN_USERNAME"],
            email=current_app.config["DEFAULT_ADMIN_EMAIL"],
            full_name="Campus Network Administrator",
            role="administrator",
        )
        admin.set_password(current_app.config["DEFAULT_ADMIN_PASSWORD"])
        db.session.add(admin)
        db.session.commit()

    # 3. Seed demo campus network devices only if empty
    if Device.query.first():
        return

    now = utcnow()
    sample_devices = [
        {
            "name": "Main Gateway",
            "hostname": "gw-main.campus.local",
            "ip_address": "192.168.1.1",
            "mac_address": "00:1A:2B:3C:4D:01",
            "device_type": "Router",
            "location": "Data Center - Rack A1",
            "department": "IT Infrastructure",
            "connection_method": "Fiber",
            "status": "online",
            "snmp_enabled": True,
            "is_critical": True,
            "vendor": "Cisco",
            "os_info": "IOS XE 17.9",
            "description": "Primary WAN edge gateway connecting the campus LAN to the ISP.",
            "last_latency_ms": 4.2,
            "last_packet_loss": 0.0,
            "last_cpu_percent": 22.4,
            "last_memory_percent": 41.2,
            "node_key": "node-gateway",
            "pos": (420, 145),
            "layer": "core",
        },
        {
            "name": "Main Router",
            "hostname": "rtr-core-01.campus.local",
            "ip_address": "192.168.1.2",
            "mac_address": "00:1A:2B:3C:4D:02",
            "device_type": "Router",
            "location": "Data Center - Rack A2",
            "department": "IT Infrastructure",
            "connection_method": "Fiber",
            "status": "online",
            "snmp_enabled": True,
            "is_critical": True,
            "vendor": "Cisco",
            "os_info": "IOS XE 17.9",
            "description": "Core L3 router performing inter-VLAN routing and packet forwarding.",
            "last_latency_ms": 6.8,
            "last_packet_loss": 0.0,
            "last_cpu_percent": 31.5,
            "last_memory_percent": 48.0,
            "node_key": "node-router",
            "pos": (420, 275),
            "layer": "core",
        },
        {
            "name": "Computer Lab Switch",
            "hostname": "sw-lab-01.campus.local",
            "ip_address": "192.168.1.3",
            "mac_address": "00:1A:2B:3C:4D:03",
            "device_type": "Switch",
            "location": "Engineering Block - Lab 201",
            "department": "Computer Science",
            "connection_method": "Fiber",
            "status": "online",
            "snmp_enabled": True,
            "is_critical": True,
            "vendor": "Juniper",
            "os_info": "Junos OS 22.4",
            "description": "24-port Gigabit L2 managed switch serving Computer Lab workstations.",
            "last_latency_ms": 11.4,
            "last_packet_loss": 0.0,
            "last_cpu_percent": 18.2,
            "last_memory_percent": 35.6,
            "node_key": "node-lab-switch",
            "pos": (170, 415),
            "layer": "distribution",
        },
        {
            "name": "Library Access Point",
            "hostname": "ap-lib-01.campus.local",
            "ip_address": "192.168.1.4",
            "mac_address": "00:1A:2B:3C:4D:04",
            "device_type": "Access Point",
            "location": "Central Library - 2nd Floor",
            "department": "Library Services",
            "connection_method": "Ethernet",
            "status": "online",
            "snmp_enabled": False,
            "is_critical": False,
            "vendor": "Ubiquiti",
            "os_info": "UniFi 6.6",
            "description": "Dual-band Wi-Fi 6 access point serving library students and staff.",
            "last_latency_ms": 18.9,
            "last_packet_loss": 0.4,
            "last_cpu_percent": None,
            "last_memory_percent": None,
            "node_key": "node-lib-ap",
            "pos": (670, 415),
            "layer": "distribution",
        },
        {
            "name": "Administration Server",
            "hostname": "srv-admin-01.campus.local",
            "ip_address": "192.168.1.10",
            "mac_address": "00:1A:2B:3C:4D:10",
            "device_type": "Server",
            "location": "Data Center - Rack B1",
            "department": "Administration",
            "connection_method": "Fiber",
            "status": "online",
            "snmp_enabled": True,
            "is_critical": True,
            "vendor": "Dell PowerEdge",
            "os_info": "Ubuntu Server 22.04 LTS",
            "description": "Hosts campus ERP, DNS, DHCP records, and internal portal services.",
            "last_latency_ms": 8.1,
            "last_packet_loss": 0.0,
            "last_cpu_percent": 44.3,
            "last_memory_percent": 62.7,
            "node_key": "node-admin-server",
            "pos": (420, 415),
            "layer": "server",
        },
        {
            "name": "Computer Lab PC 1",
            "hostname": "lab-pc-01.campus.local",
            "ip_address": "192.168.1.101",
            "mac_address": "00:1A:2B:3C:4D:A1",
            "device_type": "Desktop",
            "location": "Engineering Block - Lab 201",
            "department": "Computer Science",
            "connection_method": "Ethernet",
            "status": "online",
            "snmp_enabled": False,
            "is_critical": False,
            "vendor": "HP EliteDesk",
            "os_info": "Windows 11 Pro",
            "description": "Student workstation #1 in Computer Networking Lab.",
            "last_latency_ms": 14.5,
            "last_packet_loss": 0.0,
            "last_cpu_percent": None,
            "last_memory_percent": None,
            "node_key": "node-lab-pc1",
            "pos": (60, 560),
            "layer": "access",
        },
        {
            "name": "Computer Lab PC 2",
            "hostname": "lab-pc-02.campus.local",
            "ip_address": "192.168.1.102",
            "mac_address": "00:1A:2B:3C:4D:A2",
            "device_type": "Desktop",
            "location": "Engineering Block - Lab 201",
            "department": "Computer Science",
            "connection_method": "Ethernet",
            "status": "warning",
            "snmp_enabled": False,
            "is_critical": False,
            "vendor": "HP EliteDesk",
            "os_info": "Windows 11 Pro",
            "description": "Student workstation #2 experiencing elevated latency in demo scenario.",
            "last_latency_ms": 94.2,
            "last_packet_loss": 3.5,
            "last_cpu_percent": None,
            "last_memory_percent": None,
            "node_key": "node-lab-pc2",
            "pos": (260, 560),
            "layer": "access",
        },
        {
            "name": "Library PC",
            "hostname": "lib-pc-01.campus.local",
            "ip_address": "192.168.1.103",
            "mac_address": "00:1A:2B:3C:4D:A3",
            "device_type": "Desktop",
            "location": "Central Library - 2nd Floor",
            "department": "Library Services",
            "connection_method": "Wi-Fi",
            "status": "online",
            "snmp_enabled": False,
            "is_critical": False,
            "vendor": "Lenovo ThinkCentre",
            "os_info": "Windows 11 Pro",
            "description": "Public catalog and research terminal in the Central Library.",
            "last_latency_ms": 26.4,
            "last_packet_loss": 0.8,
            "last_cpu_percent": None,
            "last_memory_percent": None,
            "node_key": "node-lib-pc",
            "pos": (670, 560),
            "layer": "access",
        },
    ]

    # Create Internet Cloud node
    db.session.add(
        TopologyNode(
            node_key="node-internet",
            device_id=None,
            label="Internet (ISP)",
            node_type="Internet",
            ip_address="203.0.113.1",
            position_x=420,
            position_y=20,
            layer="internet",
        )
    )

    created_devices = []
    for item in sample_devices:
        device = Device(
            name=item["name"],
            hostname=item["hostname"],
            ip_address=item["ip_address"],
            mac_address=item["mac_address"],
            device_type=item["device_type"],
            location=item["location"],
            department=item["department"],
            connection_method=item["connection_method"],
            status=item["status"],
            snmp_enabled=item["snmp_enabled"],
            snmp_host=item["ip_address"] if item["snmp_enabled"] else None,
            is_critical=item["is_critical"],
            is_simulated=True,
            vendor=item["vendor"],
            os_info=item["os_info"],
            description=item["description"],
            last_latency_ms=item["last_latency_ms"],
            last_packet_loss=item["last_packet_loss"],
            last_cpu_percent=item["last_cpu_percent"],
            last_memory_percent=item["last_memory_percent"],
            last_seen=now,
        )
        db.session.add(device)
        db.session.flush()
        created_devices.append((device, item))

        # IP Address inventory entry
        db.session.add(
            IPAddress(
                ip_address=item["ip_address"],
                cidr_prefix=24,
                subnet_mask="255.255.255.0",
                gateway="192.168.1.1",
                dns_server="192.168.1.10, 8.8.8.8",
                vlan="VLAN 10" if item["device_type"] in ("Router", "Switch", "Server") else "VLAN 20",
                allocation_status="assigned",
                notes=f"Auto-seeded campus allocation for {item['name']}",
                device_id=device.id,
            )
        )

        # Sample interface for critical devices
        db.session.add(
            NetworkInterface(
                device_id=device.id,
                name="GigabitEthernet0/1" if item["device_type"] in ("Router", "Switch") else "eth0",
                mac_address=item["mac_address"],
                ip_address=item["ip_address"],
                speed_mbps=1000.0 if item["connection_method"] in ("Fiber", "Ethernet") else 300.0,
                status="up" if item["status"] != "offline" else "down",
                rx_bytes=random.randint(50_000_000, 900_000_000),
                tx_bytes=random.randint(30_000_000, 600_000_000),
                source="simulated",
            )
        )

        # Topology node
        db.session.add(
            TopologyNode(
                node_key=item["node_key"],
                device_id=device.id,
                label=item["name"],
                node_type=item["device_type"],
                ip_address=item["ip_address"],
                position_x=item["pos"][0],
                position_y=item["pos"][1],
                layer=item["layer"],
            )
        )

    # Extra reserved IP entry for demo subnet overview
    db.session.add(
        IPAddress(
            ip_address="192.168.1.250",
            cidr_prefix=24,
            subnet_mask="255.255.255.0",
            gateway="192.168.1.1",
            dns_server="192.168.1.10, 8.8.8.8",
            vlan="VLAN 10",
            allocation_status="reserved",
            notes="Reserved for backup monitoring node",
            device_id=None,
        )
    )

    # Topology connections
    edges = [
        ("edge-isp-gw", "node-internet", "node-gateway", "wan", 1000, "ISP Uplink • 1 Gbps"),
        ("edge-gw-rtr", "node-gateway", "node-router", "fiber", 10000, "10G Fiber"),
        ("edge-rtr-labsw", "node-router", "node-lab-switch", "fiber", 1000, "1G Fiber"),
        ("edge-rtr-srv", "node-router", "node-admin-server", "fiber", 10000, "10G Core"),
        ("edge-rtr-ap", "node-router", "node-lib-ap", "ethernet", 1000, "1G PoE"),
        ("edge-labsw-pc1", "node-lab-switch", "node-lab-pc1", "ethernet", 1000, "Cat6 1G"),
        ("edge-labsw-pc2", "node-lab-switch", "node-lab-pc2", "ethernet", 1000, "Cat6 1G"),
        ("edge-ap-libpc", "node-lib-ap", "node-lib-pc", "wireless", 300, "Wi-Fi 6"),
    ]
    for e_key, src, tgt, l_type, bw, lbl in edges:
        db.session.add(
            TopologyConnection(
                edge_key=e_key,
                source_node_key=src,
                target_node_key=tgt,
                link_type=l_type,
                bandwidth_mbps=bw,
                label=lbl,
            )
        )

    # Seed historical traffic & monitoring records (last 60 minutes, 24 points)
    rng = random.Random(42)
    for i in range(24, 0, -1):
        ts = now - timedelta(minutes=i * 2.5)
        total_up = 0.0
        total_down = 0.0
        for device, item in created_devices:
            base = 420 if item["device_type"] in ("Router", "Server") else (210 if item["device_type"] in ("Switch", "Access Point") else 85)
            up = round(max(12.0, rng.gauss(base * 0.55, base * 0.14)), 2)
            down = round(max(20.0, rng.gauss(base * 1.15, base * 0.2)), 2)
            total_up += up
            total_down += down
            db.session.add(
                TrafficRecord(
                    device_id=device.id,
                    interface_name="GigabitEthernet0/1" if item["device_type"] in ("Router", "Switch") else "eth0",
                    upload_kbps=up,
                    download_kbps=down,
                    bytes_sent=int(up * 128 * 150),
                    bytes_recv=int(down * 128 * 150),
                    packets_sent=int(up * 110),
                    packets_recv=int(down * 140),
                    utilization_percent=round(min(98.0, (up + down) / 18.0), 2),
                    data_source="simulated",
                    timestamp=ts,
                )
            )
            lat = item["last_latency_ms"] + rng.uniform(-2.0, 4.0)
            db.session.add(
                MonitoringRecord(
                    device_id=device.id,
                    status=item["status"],
                    latency_ms=round(max(1.0, lat), 2),
                    packet_loss=round(max(0.0, (item["last_packet_loss"] or 0.0) + rng.uniform(-0.2, 0.3)), 2),
                    cpu_percent=round(max(5.0, min(95.0, item["last_cpu_percent"] + rng.uniform(-4, 4))), 1) if item["last_cpu_percent"] is not None else None,
                    memory_percent=round(max(10.0, min(95.0, item["last_memory_percent"] + rng.uniform(-2, 2))), 1) if item["last_memory_percent"] is not None else None,
                    check_method="simulated",
                    timestamp=ts,
                )
            )
        # Campus aggregate record
        db.session.add(
            TrafficRecord(
                device_id=None,
                interface_name="campus-aggregate",
                upload_kbps=round(total_up, 2),
                download_kbps=round(total_down, 2),
                bytes_sent=int(total_up * 128 * 150),
                bytes_recv=int(total_down * 128 * 150),
                packets_sent=int(total_up * 110),
                packets_recv=int(total_down * 140),
                utilization_percent=round(min(98.0, (total_up + total_down) / 100.0), 2),
                data_source="simulated",
                timestamp=ts,
            )
        )

    # Seed one informative alert and one latency warning for demo visibility
    pc2 = next(d for d, it in created_devices if it["ip_address"] == "192.168.1.102")
    db.session.add(
        NetworkAlert(
            device_id=pc2.id,
            alert_key=f"high-latency-{pc2.id}",
            title="Elevated Latency Detected (Simulated)",
            severity="warning",
            category="latency",
            description="Computer Lab PC 2 (192.168.1.102) recorded 94.2 ms latency during simulated monitoring (threshold: 80 ms).",
            status="active",
            is_simulated=True,
            created_at=now - timedelta(minutes=8),
        )
    )
    srv = next(d for d, it in created_devices if it["ip_address"] == "192.168.1.10")
    db.session.add(
        NetworkAlert(
            device_id=srv.id,
            alert_key=f"demo-mode-init-{srv.id}",
            title="Simulation Mode Active",
            severity="info",
            category="system",
            description="Campus monitoring is currently running in simulation mode with seeded devices. Switch to Live Mode in Settings to monitor local psutil interfaces and real ICMP targets.",
            status="active",
            is_simulated=True,
            created_at=now - timedelta(minutes=15),
        )
    )

    db.session.commit()
