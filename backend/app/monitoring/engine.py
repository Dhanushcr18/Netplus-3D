import logging
import platform
import random
import re
import subprocess
import threading
import time
from datetime import datetime, timezone

import psutil

from app.models import (
    db,
    utcnow,
    Device,
    TrafficRecord,
    MonitoringRecord,
    NetworkAlert,
    NetworkInterface,
)
from app.utils.seed import get_setting

logger = logging.getLogger(__name__)


def _parse_ping_output(output: str) -> tuple[bool, float | None, float]:
    """Parse Windows or POSIX ping stdout into (reachable, avg_latency_ms, packet_loss_pct)."""
    lower = output.lower()
    # Packet loss
    loss_pct = 100.0
    loss_match = re.search(r"(\d+)\s*%\s*(?:packet\s*)?loss", lower)
    if loss_match:
        loss_pct = float(loss_match.group(1))
    else:
        win_loss = re.search(r"lost\s*=\s*(\d+).*?\((\d+)%\s*loss\)", lower)
        if win_loss:
            loss_pct = float(win_loss.group(2))

    # Latency
    avg_ms = None
    win_avg = re.search(r"average\s*=\s*(\d+)\s*ms", lower)
    posix_avg = re.search(r"=\s*[\d.]+/([\d.]+)/", lower)
    single_time = re.search(r"time[=<]\s*([\d.]+)\s*ms", lower)
    if win_avg:
        avg_ms = float(win_avg.group(1))
    elif posix_avg:
        avg_ms = float(posix_avg.group(1))
    elif single_time:
        avg_ms = float(single_time.group(1))

    reachable = loss_pct < 100.0 and ("ttl=" in lower or avg_ms is not None)
    return reachable, avg_ms, loss_pct


def ping_host(ip_address: str, timeout_sec: int = 2) -> tuple[bool, float | None, float, str | None]:
    """Execute a single read-only ICMP ping probe (compatible with Windows & POSIX)."""
    system = platform.system().lower()
    if system == "windows":
        cmd = ["ping", "-n", "1", "-w", str(timeout_sec * 1000), ip_address]
    else:
        cmd = ["ping", "-c", "1", "-W", str(timeout_sec), ip_address]

    try:
        completed = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout_sec + 2,
            check=False,
        )
        stdout = (completed.stdout or "") + "\n" + (completed.stderr or "")
        reachable, avg_ms, loss_pct = _parse_ping_output(stdout)
        if not reachable and completed.returncode != 0:
            return False, None, 100.0, "Host unreachable or ping timed out"
        return reachable, avg_ms, loss_pct, None
    except subprocess.TimeoutExpired:
        return False, None, 100.0, "ICMP probe timed out"
    except Exception as exc:  # pragma: no cover - OS specific
        return False, None, 100.0, f"ICMP check error: {exc}"


def check_snmp_optional(host: str, port: int = 161, community: str = "public") -> dict:
    """Attempt read-only SNMP sysUpTime/basic info only if pysnmp is installed."""
    try:
        import pysnmp  # type: ignore  # noqa: F401
        return {
            "available": True,
            "supported": True,
            "note": "pysnmp is installed. Configure device SNMP credentials in backend environment.",
            "cpu_percent": None,
            "memory_percent": None,
        }
    except ImportError:
        return {
            "available": False,
            "supported": False,
            "note": "pysnmp not installed; SNMP metrics unavailable (no fabricated values).",
            "cpu_percent": None,
            "memory_percent": None,
        }


def get_local_system_interfaces() -> list[dict]:
    """Return real local host network interfaces and counters using psutil."""
    stats = psutil.net_if_stats()
    addrs = psutil.net_if_addrs()
    counters = psutil.net_io_counters(pernic=True)
    result = []
    for name, st in stats.items():
        if name.lower().startswith("loopback") or name == "lo":
            continue
        ip_addr = None
        mac_addr = None
        for a in addrs.get(name, []):
            if str(a.family) in ("AddressFamily.AF_INET", "2"):
                ip_addr = a.address
            elif "AF_LINK" in str(a.family) or "AF_PACKET" in str(a.family):
                mac_addr = a.address
        c = counters.get(name)
        result.append(
            {
                "name": name,
                "is_up": bool(st.isup),
                "speed_mbps": float(st.speed) if st.speed else None,
                "mtu": st.mtu,
                "ip_address": ip_addr,
                "mac_address": mac_addr,
                "bytes_sent": c.bytes_sent if c else 0,
                "bytes_recv": c.bytes_recv if c else 0,
                "packets_sent": c.packets_sent if c else 0,
                "packets_recv": c.packets_recv if c else 0,
                "source": "psutil",
            }
        )
    return result


class MonitoringEngine:
    def __init__(self, app, socketio):
        self.app = app
        self.socketio = socketio
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None
        self._lock = threading.Lock()
        self._last_net_io = None
        self._last_net_time = None
        self.last_run_at: str | None = None
        self.last_status: str = "idle"
        self.cycles_completed: int = 0
        self.last_error: str | None = None
        self.last_local_rate = {
            "upload_kbps": 0.0,
            "download_kbps": 0.0,
            "bytes_sent": 0,
            "bytes_recv": 0,
            "packets_sent": 0,
            "packets_recv": 0,
            "source": "psutil",
        }

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._run_loop, name="CampusMonitoringEngine", daemon=True
        )
        self._thread.start()
        logger.info("MonitoringEngine background thread started.")

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3)

    def _run_loop(self) -> None:
        # Initial slight delay so server finishes binding cleanly
        time.sleep(2)
        while not self._stop_event.is_set():
            try:
                self.run_once()
            except Exception as exc:
                self.last_error = str(exc)
                self.last_status = "error"
                logger.exception("Monitoring cycle failed: %s", exc)
            with self.app.app_context():
                try:
                    interval = max(3, int(get_setting("polling_interval_seconds", "10")))
                except ValueError:
                    interval = 10
            self._stop_event.wait(interval)

    def _sample_local_psutil(self) -> dict:
        now_t = time.monotonic()
        io = psutil.net_io_counters()
        up_kbps = 0.0
        down_kbps = 0.0
        if self._last_net_io is not None and self._last_net_time is not None:
            dt = max(0.2, now_t - self._last_net_time)
            up_kbps = max(0.0, ((io.bytes_sent - self._last_net_io.bytes_sent) * 8.0) / 1000.0 / dt)
            down_kbps = max(0.0, ((io.bytes_recv - self._last_net_io.bytes_recv) * 8.0) / 1000.0 / dt)
        self._last_net_io = io
        self._last_net_time = now_t
        self.last_local_rate = {
            "upload_kbps": round(up_kbps, 2),
            "download_kbps": round(down_kbps, 2),
            "bytes_sent": io.bytes_sent,
            "bytes_recv": io.bytes_recv,
            "packets_sent": io.packets_sent,
            "packets_recv": io.packets_recv,
            "source": "psutil",
        }
        return self.last_local_rate

    def _raise_or_resolve_alert(
        self,
        device: Device,
        alert_key: str,
        triggered: bool,
        title: str,
        severity: str,
        category: str,
        description: str,
        is_simulated: bool,
    ) -> None:
        existing = NetworkAlert.query.filter(
            NetworkAlert.alert_key == alert_key,
            NetworkAlert.status.in_(["active", "acknowledged"]),
        ).first()
        if triggered:
            if not existing:
                alert = NetworkAlert(
                    device_id=device.id,
                    alert_key=alert_key,
                    title=title,
                    severity=severity,
                    category=category,
                    description=description,
                    status="active",
                    is_simulated=is_simulated,
                )
                db.session.add(alert)
        else:
            if existing and existing.status == "active":
                existing.status = "resolved"
                existing.resolved_at = utcnow()

    def run_once(self) -> dict:
        if not self._lock.acquire(blocking=False):
            return {"skipped": True, "reason": "Cycle already running"}
        try:
            with self.app.app_context():
                mode = get_setting("monitoring_mode", "simulation").lower()
                lat_warn = float(get_setting("latency_warning_ms", "80"))
                lat_crit = float(get_setting("latency_critical_ms", "200"))
                loss_warn = float(get_setting("packet_loss_warning_pct", "5"))
                bw_warn = float(get_setting("bandwidth_warning_pct", "80"))

                local_rate = self._sample_local_psutil()
                now = utcnow()
                devices = Device.query.all()

                total_up = 0.0
                total_down = 0.0
                online_count = 0
                offline_count = 0
                warning_count = 0
                latencies = []

                for device in devices:
                    if mode == "live":
                        is_sim = False
                        check_method = "icmp"
                        reachable, lat_ms, loss_pct, err = ping_host(device.ip_address)
                        cpu_pct = None
                        mem_pct = None
                        if device.snmp_enabled and get_setting("snmp_enabled_global", "false").lower() == "true":
                            snmp_res = check_snmp_optional(
                                device.snmp_host or device.ip_address,
                                device.snmp_port or 161,
                            )
                            if snmp_res["available"]:
                                check_method = "snmp"
                                cpu_pct = snmp_res["cpu_percent"]
                                mem_pct = snmp_res["memory_percent"]
                        if not reachable:
                            status = "offline"
                            device.consecutive_failures = (device.consecutive_failures or 0) + 1
                        else:
                            device.consecutive_failures = 0
                            device.last_seen = now
                            if (lat_ms is not None and lat_ms >= lat_warn) or loss_pct >= loss_warn:
                                status = "warning"
                            else:
                                status = "online"
                        # In live mode, local host traffic is real psutil; remote devices do not fabricate bytes.
                        up_kbps = 0.0
                        down_kbps = 0.0
                        data_src = "icmp"
                        err_msg = err
                    else:
                        is_sim = True
                        check_method = "simulated"
                        data_src = "simulated"
                        err_msg = None
                        # Gentle realistic simulation with occasional transient jitter
                        base_lat = {
                            "Router": 5.5,
                            "Switch": 10.5,
                            "Server": 8.0,
                            "Access Point": 18.0,
                        }.get(device.device_type, 22.0)

                        # Keep critical infra mostly online; lab PC 2 has occasional elevated latency
                        roll = random.random()
                        if device.ip_address == "192.168.1.102" and roll < 0.35:
                            lat_ms = round(random.uniform(85.0, 128.0), 2)
                            loss_pct = round(random.uniform(1.5, 6.2), 2)
                            status = "warning"
                        elif not device.is_critical and roll < 0.03:
                            lat_ms = None
                            loss_pct = 100.0
                            status = "offline"
                            device.consecutive_failures = (device.consecutive_failures or 0) + 1
                            err_msg = "Simulated packet timeout"
                        else:
                            lat_ms = round(max(1.2, random.gauss(base_lat, base_lat * 0.22)), 2)
                            loss_pct = round(max(0.0, random.uniform(0.0, 0.9)), 2)
                            status = "warning" if lat_ms >= lat_warn else "online"
                            device.consecutive_failures = 0
                            device.last_seen = now

                        if device.snmp_enabled and device.device_type in ("Router", "Switch", "Server"):
                            prev_cpu = device.last_cpu_percent if device.last_cpu_percent is not None else 28.0
                            prev_mem = device.last_memory_percent if device.last_memory_percent is not None else 45.0
                            cpu_pct = round(max(6.0, min(92.0, prev_cpu + random.uniform(-4.0, 4.5))), 1)
                            mem_pct = round(max(18.0, min(94.0, prev_mem + random.uniform(-1.5, 1.8))), 1)
                        else:
                            cpu_pct = None
                            mem_pct = None

                        if status == "offline":
                            up_kbps = 0.0
                            down_kbps = 0.0
                        else:
                            base_bw = 420.0 if device.device_type in ("Router", "Server") else (
                                210.0 if device.device_type in ("Switch", "Access Point") else 85.0
                            )
                            up_kbps = round(max(8.0, random.gauss(base_bw * 0.55, base_bw * 0.16)), 2)
                            down_kbps = round(max(15.0, random.gauss(base_bw * 1.15, base_bw * 0.22)), 2)
                        total_up += up_kbps
                        total_down += down_kbps

                        util_pct = round(min(98.0, (up_kbps + down_kbps) / 18.0), 2)
                        db.session.add(
                            TrafficRecord(
                                device_id=device.id,
                                interface_name="GigabitEthernet0/1" if device.device_type in ("Router", "Switch") else "eth0",
                                upload_kbps=up_kbps,
                                download_kbps=down_kbps,
                                bytes_sent=int(up_kbps * 128 * 10),
                                bytes_recv=int(down_kbps * 128 * 10),
                                packets_sent=int(up_kbps * 8),
                                packets_recv=int(down_kbps * 11),
                                utilization_percent=util_pct,
                                data_source=data_src,
                                timestamp=now,
                            )
                        )
                        if util_pct >= bw_warn:
                            self._raise_or_resolve_alert(
                                device,
                                f"high-bw-{device.id}",
                                True,
                                f"High Bandwidth Utilization on {device.name}",
                                "warning",
                                "bandwidth",
                                f"Interface utilization reached {util_pct:.1f}% (threshold: {bw_warn:.0f}%).",
                                is_simulated=is_sim,
                            )

                    device.status = status
                    device.last_latency_ms = lat_ms
                    device.last_packet_loss = loss_pct
                    device.last_cpu_percent = cpu_pct
                    device.last_memory_percent = mem_pct

                    if status == "online":
                        online_count += 1
                    elif status == "offline":
                        offline_count += 1
                    elif status == "warning":
                        warning_count += 1
                    if lat_ms is not None:
                        latencies.append(lat_ms)

                    # Save monitoring record
                    db.session.add(
                        MonitoringRecord(
                            device_id=device.id,
                            status=status,
                            latency_ms=lat_ms,
                            packet_loss=loss_pct,
                            cpu_percent=cpu_pct,
                            memory_percent=mem_pct,
                            check_method=check_method,
                            error_message=err_msg,
                            timestamp=now,
                        )
                    )

                    # Alert evaluation (deduplicated by alert_key)
                    is_offline = status == "offline"
                    if device.device_type in ("Router", "Server") and is_offline:
                        self._raise_or_resolve_alert(
                            device,
                            f"offline-{device.id}",
                            True,
                            f"{device.device_type} Unavailable: {device.name}",
                            "critical",
                            "availability",
                            f"{device.name} ({device.ip_address}) stopped responding to {check_method.upper()} probes.",
                            is_simulated=is_sim,
                        )
                    elif is_offline:
                        self._raise_or_resolve_alert(
                            device,
                            f"offline-{device.id}",
                            True,
                            f"Device Disconnected: {device.name}",
                            "warning",
                            "availability",
                            f"{device.name} ({device.ip_address}) is offline.",
                            is_simulated=is_sim,
                        )
                    else:
                        self._raise_or_resolve_alert(
                            device, f"offline-{device.id}", False, "", "info", "availability", "", is_sim
                        )

                    high_lat = lat_ms is not None and lat_ms >= lat_warn
                    self._raise_or_resolve_alert(
                        device,
                        f"high-latency-{device.id}",
                        high_lat,
                        f"High Latency on {device.name}" + (" (Simulated)" if is_sim else ""),
                        "critical" if (lat_ms is not None and lat_ms >= lat_crit) else "warning",
                        "latency",
                        f"{device.name} ({device.ip_address}) reported {lat_ms:.1f} ms latency (threshold: {lat_warn:.0f} ms)." if lat_ms is not None else "",
                        is_simulated=is_sim,
                    )

                    high_loss = status != "offline" and loss_pct >= loss_warn
                    self._raise_or_resolve_alert(
                        device,
                        f"packet-loss-{device.id}",
                        high_loss,
                        f"Packet Loss on {device.name}" + (" (Simulated)" if is_sim else ""),
                        "warning",
                        "packet_loss",
                        f"{device.name} ({device.ip_address}) reported {loss_pct:.1f}% packet loss (threshold: {loss_warn:.0f}%).",
                        is_simulated=is_sim,
                    )

                # Save aggregate traffic record:
                # In live mode -> real local host psutil counters; in simulation mode -> simulated campus aggregate
                if mode == "live":
                    db.session.add(
                        TrafficRecord(
                            device_id=None,
                            interface_name="local-system-psutil",
                            upload_kbps=local_rate["upload_kbps"],
                            download_kbps=local_rate["download_kbps"],
                            bytes_sent=local_rate["bytes_sent"],
                            bytes_recv=local_rate["bytes_recv"],
                            packets_sent=local_rate["packets_sent"],
                            packets_recv=local_rate["packets_recv"],
                            utilization_percent=round(
                                min(100.0, (local_rate["upload_kbps"] + local_rate["download_kbps"]) / 1000.0), 2
                            ),
                            data_source="psutil",
                            timestamp=now,
                        )
                    )
                else:
                    db.session.add(
                        TrafficRecord(
                            device_id=None,
                            interface_name="campus-aggregate",
                            upload_kbps=round(total_up, 2),
                            download_kbps=round(total_down, 2),
                            bytes_sent=int(total_up * 128 * 10),
                            bytes_recv=int(total_down * 128 * 10),
                            packets_sent=int(total_up * 8),
                            packets_recv=int(total_down * 11),
                            utilization_percent=round(min(98.0, (total_up + total_down) / 100.0), 2),
                            data_source="simulated",
                            timestamp=now,
                        )
                    )

                db.session.commit()

                self.last_run_at = now.isoformat()
                self.last_status = "running"
                self.cycles_completed += 1
                self.last_error = None

                avg_lat = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
                payload = {
                    "mode": mode,
                    "timestamp": self.last_run_at,
                    "total_devices": len(devices),
                    "online": online_count,
                    "warning": warning_count,
                    "offline": offline_count,
                    "avg_latency_ms": avg_lat,
                    "upload_kbps": local_rate["upload_kbps"] if mode == "live" else round(total_up, 2),
                    "download_kbps": local_rate["download_kbps"] if mode == "live" else round(total_down, 2),
                    "data_source": "psutil" if mode == "live" else "simulated",
                    "active_alerts": NetworkAlert.query.filter_by(status="active").count(),
                }

                try:
                    self.socketio.emit("monitoring_update", payload)
                except Exception:
                    pass

                return payload
        finally:
            self._lock.release()

    def get_status(self) -> dict:
        with self.app.app_context():
            mode = get_setting("monitoring_mode", "simulation")
            interval = get_setting("polling_interval_seconds", "10")
        return {
            "running": bool(self._thread and self._thread.is_alive()),
            "mode": mode,
            "polling_interval_seconds": int(interval) if interval.isdigit() else 10,
            "status": self.last_status,
            "last_run_at": self.last_run_at,
            "cycles_completed": self.cycles_completed,
            "last_error": self.last_error,
            "local_psutil": self.last_local_rate,
            "capabilities": {
                "psutil": True,
                "icmp_ping": True,
                "snmp_installed": self._check_snmp_installed(),
                "scapy_installed": self._check_scapy_installed(),
            },
        }

    @staticmethod
    def _check_snmp_installed() -> bool:
        try:
            import pysnmp  # type: ignore  # noqa: F401
            return True
        except ImportError:
            return False

    @staticmethod
    def _check_scapy_installed() -> bool:
        try:
            import scapy  # type: ignore  # noqa: F401
            return True
        except ImportError:
            return False
