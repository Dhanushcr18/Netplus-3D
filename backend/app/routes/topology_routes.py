import uuid
from flask import Blueprint, jsonify, request
from app.models import db, Device, TopologyNode, TopologyConnection
from app.utils.security import token_required

topology_bp = Blueprint("topology", __name__, url_prefix="/api/topology")


@topology_bp.get("")
@token_required
def get_topology():
    nodes = TopologyNode.query.all()
    edges = TopologyConnection.query.all()
    status_map = {}
    node_dicts = []
    for n in nodes:
        d = n.to_dict()
        status_map[n.node_key] = d["data"]["status"]
        node_dicts.append(d)
    edge_dicts = [e.to_dict(status_map) for e in edges]
    return jsonify({"nodes": node_dicts, "edges": edge_dicts}), 200


@topology_bp.post("")
@token_required
def save_topology():
    data = request.get_json(silent=True) or {}
    nodes_in = data.get("nodes")
    edges_in = data.get("edges")

    if isinstance(nodes_in, list):
        for n in nodes_in:
            node_key = n.get("id")
            if not node_key:
                continue
            pos = n.get("position") or {}
            existing = TopologyNode.query.filter_by(node_key=node_key).first()
            if existing:
                existing.position_x = float(pos.get("x", existing.position_x))
                existing.position_y = float(pos.get("y", existing.position_y))
                if n.get("data", {}).get("label"):
                    existing.label = n["data"]["label"]
            else:
                db.session.add(
                    TopologyNode(
                        node_key=node_key,
                        device_id=n.get("device_id"),
                        label=n.get("data", {}).get("label", "New Node"),
                        node_type=n.get("data", {}).get("nodeType", "Other"),
                        ip_address=n.get("data", {}).get("ipAddress"),
                        position_x=float(pos.get("x", 200)),
                        position_y=float(pos.get("y", 200)),
                        layer=n.get("data", {}).get("layer", "access"),
                    )
                )

    if isinstance(edges_in, list):
        for e in edges_in:
            src = e.get("source")
            tgt = e.get("target")
            if not src or not tgt:
                continue
            e_key = e.get("id") or f"edge-{src}-{tgt}"
            if not TopologyConnection.query.filter_by(edge_key=e_key).first():
                db.session.add(
                    TopologyConnection(
                        edge_key=e_key,
                        source_node_key=src,
                        target_node_key=tgt,
                        link_type=(e.get("data") or {}).get("linkType", "ethernet"),
                        bandwidth_mbps=float((e.get("data") or {}).get("bandwidthMbps", 1000)),
                        label=e.get("label") or "1G Link",
                    )
                )

    db.session.commit()
    return get_topology()


@topology_bp.post("/nodes")
@token_required
def add_node():
    data = request.get_json(silent=True) or {}
    label = (data.get("label") or "").strip()
    if not label:
        return jsonify({"error": "Node label is required"}), 400
    device_id = data.get("device_id")
    device = Device.query.get(device_id) if device_id else None
    node = TopologyNode(
        node_key=f"node-{uuid.uuid4().hex[:8]}",
        device_id=device.id if device else None,
        label=label,
        node_type=data.get("node_type") or (device.device_type if device else "Switch"),
        ip_address=data.get("ip_address") or (device.ip_address if device else None),
        position_x=float(data.get("position_x", 350)),
        position_y=float(data.get("position_y", 300)),
        layer=data.get("layer", "access"),
    )
    db.session.add(node)
    db.session.commit()
    return jsonify({"node": node.to_dict()}), 201


@topology_bp.delete("/nodes/<node_key>")
@token_required
def delete_node(node_key: str):
    node = TopologyNode.query.filter_by(node_key=node_key).first_or_404()
    TopologyConnection.query.filter(
        (TopologyConnection.source_node_key == node_key)
        | (TopologyConnection.target_node_key == node_key)
    ).delete()
    db.session.delete(node)
    db.session.commit()
    return jsonify({"message": "Node removed"}), 200


@topology_bp.post("/edges")
@token_required
def add_edge():
    data = request.get_json(silent=True) or {}
    src = data.get("source")
    tgt = data.get("target")
    if not src or not tgt or src == tgt:
        return jsonify({"error": "Valid distinct source and target nodes are required"}), 400
    edge = TopologyConnection(
        edge_key=f"edge-{uuid.uuid4().hex[:8]}",
        source_node_key=src,
        target_node_key=tgt,
        link_type=data.get("link_type", "ethernet"),
        bandwidth_mbps=float(data.get("bandwidth_mbps", 1000)),
        label=data.get("label") or f"{int(data.get('bandwidth_mbps', 1000))} Mbps",
    )
    db.session.add(edge)
    db.session.commit()
    return jsonify({"edge": edge.to_dict()}), 201


@topology_bp.delete("/edges/<edge_key>")
@token_required
def delete_edge(edge_key: str):
    edge = TopologyConnection.query.filter_by(edge_key=edge_key).first_or_404()
    db.session.delete(edge)
    db.session.commit()
    return jsonify({"message": "Connection removed"}), 200
