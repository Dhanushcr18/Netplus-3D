from datetime import timedelta
from flask import Blueprint, current_app, jsonify, request
from sqlalchemy import func
from app.models import db, utcnow, Device, TrafficRecord, MonitoringRecord, NetworkAlert
from app.monitoring.engine import get_local_system_interfaces
from app.utils.security import token_required
from app.utils.seed import get_setting

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")


@dashboard_bp.get("/health")
def health():
    try:
        db.session.execute(db.text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return jsonify({
        "status": "healthy" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "monitoring_mode": get_setting("monitoring_mode", "simulation"),
        "timestamp": utcnow().isoformat(),
    }), 200 if db_ok else 503


@dashboard_bp.get("/monitoring/status")
@token_required
def monitoring_status():
    engine = current_app.extensions.get("monitoring_engine")
    if not engine:
        return jsonify({"running": False, "mode": get_setting("monitoring_mode", "simulation")}), 200
    return jsonify(engine.get_status()), 200


@dashboard_bp.post("/monitoring/poll")
@token_required
def trigger_poll():
    engine = current_app.extensions.get("monitoring_engine")
    if not engine:
        return jsonify({"error": "Monitoring engine unavailable"}), 503
    result = engine.run_once()
    return jsonify({"message": "Monitoring cycle executed", "result": result}), 200


@dashboard_bp.get("/monitoring/interfaces")
@token_required
def local_interfaces():
    return jsonify({
        "source": "psutil",
        "interfaces": get_local_system_interfaces(),
        "note": "Real local host interface counters collected via psutil.",
    }), 200


@dashboard_bp.get("/dashboard/stats")
@token_required
def dashboard_stats():
    mode = get_setting("monitoring_mode", "simulation")
    devices = Device.query.all()
    total_devices = len(devices)
    active_devices = sum(1 for d in devices if d.status in ("online", "warning"))
    offline_devices = sum(1 for d in devices if d.status == "offline")
    warning_devices = sum(1 for d in devices if d.status == "warning")
    unknown_devices = sum(1 for d in devices if d.status == "unknown")

    latencies = [d.last_latency_ms for d in devices if d.last_latency_ms is not None]
    avg_latency = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
    availability = round((active_devices / total_devices) * 100.0, 1) if total_devices else 0.0

    # Latest aggregate traffic
    latest_agg = (
        TrafficRecord.query.filter(TrafficRecord.device_id.is_(None))
        .order_by(TrafficRecord.timestamp.desc())
        .first()
    )
    total_bw_kbps = round((latest_agg.upload_kbps + latest_agg.download_kbps), 2) if latest_agg else 0.0
    data_source = latest_agg.data_source if latest_agg else ("psutil" if mode == "live" else "simulated")

    # Health score (0-100)
    latency_penalty = min(25.0, max(0.0, (avg_latency - 20.0) * 0.25))
    offline_penalty = (offline_devices / max(1, total_devices)) * 55.0
    warning_penalty = (warning_devices / max(1, total_devices)) * 18.0
    health_score = round(max(0.0, min(100.0, 100.0 - latency_penalty - offline_penalty - warning_penalty)), 1)

    # Recent aggregate time series (last 20 points)
    recent_traffic = (
        TrafficRecord.query.filter(TrafficRecord.device_id.is_(None))
        .order_by(TrafficRecord.timestamp.desc())
        .limit(20)
        .all()
    )
    recent_traffic.reverse()

    # Daily usage summary (group last 7 days)
    week_ago = utcnow() - timedelta(days=7)
    daily_rows = (
        db.session.query(
            func.date(TrafficRecord.timestamp).label("day"),
            func.avg(TrafficRecord.upload_kbps).label("avg_up"),
            func.avg(TrafficRecord.download_kbps).label("avg_down"),
        )
        .filter(TrafficRecord.device_id.is_(None), TrafficRecord.timestamp >= week_ago)
        .group_by(func.date(TrafficRecord.timestamp))
        .order_by(func.date(TrafficRecord.timestamp))
        .all()
    )
    daily_usage = [
        {
            "day": str(row.day),
            "upload_kbps": round(float(row.avg_up or 0), 2),
            "download_kbps": round(float(row.avg_down or 0), 2),
        }
        for row in daily_rows
    ]

    # Top bandwidth consumers (from latest record per device)
    top_consumers = []
    for d in devices:
        rec = (
            TrafficRecord.query.filter_by(device_id=d.id)
            .order_by(TrafficRecord.timestamp.desc())
            .first()
        )
        if rec:
            top_consumers.append({
                "device_id": d.id,
                "name": d.name,
                "ip_address": d.ip_address,
                "device_type": d.device_type,
                "upload_kbps": round(rec.upload_kbps, 2),
                "download_kbps": round(rec.download_kbps, 2),
                "total_kbps": round(rec.upload_kbps + rec.download_kbps, 2),
                "data_source": rec.data_source,
            })
    top_consumers.sort(key=lambda x: x["total_kbps"], reverse=True)

    # Latency & packet loss history (averaged per timestamp across last 20 distinct timestamps)
    lat_rows = (
        db.session.query(
            MonitoringRecord.timestamp,
            func.avg(MonitoringRecord.latency_ms).label("avg_lat"),
            func.avg(MonitoringRecord.packet_loss).label("avg_loss"),
        )
        .filter(
            (MonitoringRecord.latency_ms.isnot(None)) | (MonitoringRecord.packet_loss.isnot(None))
        )
        .group_by(MonitoringRecord.timestamp)
        .order_by(MonitoringRecord.timestamp.desc())
        .limit(20)
        .all()
    )
    lat_rows.reverse()
    latency_history = [
        {
            "timestamp": row.timestamp.isoformat() if row.timestamp else None,
            "avg_latency_ms": round(float(row.avg_lat or 0), 2),
            "avg_packet_loss": round(float(row.avg_loss or 0), 2),
        }
        for row in lat_rows
    ]

    # Recent alerts
    recent_alerts = [
        a.to_dict()
        for a in NetworkAlert.query.order_by(NetworkAlert.created_at.desc()).limit(6).all()
    ]
    active_alerts_count = NetworkAlert.query.filter_by(status="active").count()

    # Recently connected devices
    recent_devices = sorted(
        devices,
        key=lambda d: d.last_seen.isoformat() if d.last_seen else "",
        reverse=True,
    )[:6]

    engine = current_app.extensions.get("monitoring_engine")
    last_update = engine.last_run_at if (engine and engine.last_run_at) else (
        latest_agg.timestamp.isoformat() if latest_agg else None
    )

    return jsonify({
        "monitoring_mode": mode,
        "data_source": data_source,
        "last_update": last_update,
        "summary": {
            "total_devices": total_devices,
            "active_devices": active_devices,
            "online_devices": sum(1 for d in devices if d.status == "online"),
            "warning_devices": warning_devices,
            "offline_devices": offline_devices,
            "unknown_devices": unknown_devices,
            "total_bandwidth_kbps": total_bw_kbps,
            "upload_kbps": round(latest_agg.upload_kbps, 2) if latest_agg else 0.0,
            "download_kbps": round(latest_agg.download_kbps, 2) if latest_agg else 0.0,
            "avg_latency_ms": avg_latency,
            "availability_percent": availability,
            "health_score": health_score,
            "active_alerts": active_alerts_count,
        },
        "status_distribution": [
            {"name": "Online", "value": sum(1 for d in devices if d.status == "online"), "color": "#10b981"},
            {"name": "Warning", "value": warning_devices, "color": "#f59e0b"},
            {"name": "Offline", "value": offline_devices, "color": "#ef4444"},
            {"name": "Unknown", "value": unknown_devices, "color": "#64748b"},
        ],
        "traffic_series": [t.to_dict() for t in recent_traffic],
        "daily_usage": daily_usage,
        "latency_history": latency_history,
        "top_consumers": top_consumers[:6],
        "recent_devices": [d.to_dict() for d in recent_devices],
        "recent_alerts": recent_alerts,
    }), 200
