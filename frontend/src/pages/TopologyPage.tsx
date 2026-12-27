import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReactFlow, {
  Background,
  Connection,
  Controls,
  Edge,
  Handle,
  MiniMap,
  Node,
  NodeProps,
  Position,
  addEdge,
  useEdgesState,
  useNodesState,
} from "reactflow";
import "reactflow/dist/style.css";
import {
  Box,
  Cloud,
  Laptop,
  Network,
  Plus,
  Router as RouterIcon,
  Save,
  Server,
  Trash2,
  Wifi,
} from "lucide-react";
import api from "../services/api";
import { useNetworkStore } from "../store/useNetworkStore";
import CampusScene3D from "../components/CampusScene3D";
import { statusColorClass } from "../utils/format";

function CampusNode({ data }: NodeProps) {
  const status = (data.status || "online").toLowerCase();
  const borderClass =
    status === "offline"
      ? "border-[#FF4D61]"
      : status === "warning"
      ? "border-[#FFB547]"
      : "border-[#00D9FF]/70";
  const dotClass =
    status === "offline" ? "bg-[#FF4D61]" : status === "warning" ? "bg-[#FFB547]" : "bg-[#21D68B]";

  const Icon = (() => {
    const t = (data.nodeType || "").toLowerCase();
    if (t.includes("internet")) return Cloud;
    if (t.includes("router")) return RouterIcon;
    if (t.includes("switch")) return Network;
    if (t.includes("server")) return Server;
    if (t.includes("access")) return Wifi;
    return Laptop;
  })();

  return (
    <div className={`min-w-[165px] rounded-xl border-2 bg-[#101827]/95 px-3.5 py-2.5 text-[#F4F7FC] shadow-lg backdrop-blur ${borderClass}`}>
      <Handle type="target" position={Position.Top} className="!bg-[#3185FF]" />
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3185FF]/15 text-[#00D9FF]">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
            <span className="truncate text-xs font-semibold">{data.label}</span>
          </div>
          <div className="font-mono text-[10px] text-[#8B9BB4]">{data.ipAddress || "No IP"}</div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-[#00D9FF]" />
    </div>
  );
}

export default function TopologyPage() {
  const navigate = useNavigate();
  const { topologyMode, setTopologyMode, fetchTopology } = useNetworkStore();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [newNodeLabel, setNewNodeLabel] = useState("");
  const [newNodeIp, setNewNodeIp] = useState("");
  const [newNodeType, setNewNodeType] = useState("Switch");

  const nodeTypes = useMemo(() => ({ campusNode: CampusNode }), []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const load2D = useCallback(async () => {
    const res = await api.get("/topology");
    setNodes(res.data.nodes || []);
    const styledEdges: Edge[] = (res.data.edges || []).map((e: any) => {
      const st = e.data?.status || "online";
      const stroke = st === "offline" ? "#FF4D61" : st === "warning" ? "#FFB547" : "#00D9FF";
      return {
        ...e,
        style: { stroke, strokeWidth: 2 },
        labelStyle: { fill: "#F4F7FC", fontSize: 10 },
        labelBgStyle: { fill: "#080D18", fillOpacity: 0.85 },
      };
    });
    setEdges(styledEdges);
  }, [setNodes, setEdges]);

  useEffect(() => {
    load2D();
  }, [load2D]);

  const onConnect = useCallback(
    async (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const res = await api.post("/topology/edges", {
        source: connection.source,
        target: connection.target,
        label: "1G Link",
      });
      const e = res.data.edge;
      setEdges((eds) =>
        addEdge(
          {
            ...e,
            animated: true,
            style: { stroke: "#00D9FF", strokeWidth: 2 },
            labelStyle: { fill: "#F4F7FC", fontSize: 10 },
            labelBgStyle: { fill: "#080D18", fillOpacity: 0.85 },
          },
          eds
        )
      );
      fetchTopology();
      showToast("Connection saved.");
    },
    [setEdges, fetchTopology]
  );

  const handleSaveLayout = async () => {
    setSaving(true);
    try {
      await api.post("/topology", { nodes, edges });
      await fetchTopology();
      showToast("Layout saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeLabel.trim()) return;
    await api.post("/topology/nodes", {
      label: newNodeLabel.trim(),
      ip_address: newNodeIp.trim() || null,
      node_type: newNodeType,
      position_x: 340 + Math.random() * 160,
      position_y: 260 + Math.random() * 140,
    });
    setNewNodeLabel("");
    setNewNodeIp("");
    await load2D();
    await fetchTopology();
    showToast("Node added.");
  };

  const handleDeleteNode = async () => {
    if (!selectedNode) return;
    await api.delete(`/topology/nodes/${selectedNode.id}`);
    setSelectedNode(null);
    await load2D();
    await fetchTopology();
    showToast("Node removed.");
  };

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Network Topology</h1>
          <p className="text-xs text-[#8B9BB4]">
            Switch seamlessly between interactive 2D React Flow and 3D Three.js digital twin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span className="rounded-lg bg-[#21D68B]/15 px-3 py-1.5 text-xs text-[#21D68B]">
              {toast}
            </span>
          )}
          <div className="flex rounded-lg border border-[#243754] bg-[#101827] p-0.5">
            <button
              onClick={() => setTopologyMode("2d")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                topologyMode === "2d" ? "bg-[#3185FF] text-white" : "text-[#8B9BB4] hover:text-white"
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              2D Topology
            </button>
            <button
              onClick={() => setTopologyMode("3d")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                topologyMode === "3d" ? "bg-[#00D9FF] text-[#080D18] font-semibold" : "text-[#8B9BB4] hover:text-white"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Topology
            </button>
          </div>
          {topologyMode === "2d" && (
            <button onClick={handleSaveLayout} disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Layout"}
            </button>
          )}
        </div>
      </div>

      {/* Add Node Bar */}
      <form onSubmit={handleAddNode} className="card flex flex-wrap items-center gap-2 p-3">
        <input className="input-field max-w-[180px]" placeholder="New node label" value={newNodeLabel} onChange={(e) => setNewNodeLabel(e.target.value)} />
        <input className="input-field max-w-[140px] font-mono" placeholder="IP (optional)" value={newNodeIp} onChange={(e) => setNewNodeIp(e.target.value)} />
        <select className="input-field max-w-[140px]" value={newNodeType} onChange={(e) => setNewNodeType(e.target.value)}>
          <option>Router</option>
          <option>Switch</option>
          <option>Access Point</option>
          <option>Server</option>
          <option>Desktop</option>
        </select>
        <button type="submit" className="btn-secondary">
          <Plus className="h-4 w-4" /> Add Node
        </button>
      </form>

      {/* Switchable Canvas */}
      <div className="relative flex-1 overflow-hidden rounded-xl">
        {topologyMode === "3d" ? (
          <CampusScene3D heightClass="h-full min-h-[460px]" />
        ) : (
          <div className="h-full rounded-xl border border-[#1E2E45] bg-[#080D18]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => setSelectedNode(node)}
              onPaneClick={() => setSelectedNode(null)}
              nodeTypes={nodeTypes}
              fitView
            >
              <Background color="#1E2E45" gap={22} size={1} />
              <Controls />
              <MiniMap style={{ backgroundColor: "#101827" }} nodeColor="#00D9FF" />
            </ReactFlow>

            {selectedNode && (
              <div className="glass-panel absolute right-4 top-4 z-10 w-64 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold">{selectedNode.data.label}</div>
                    <div className="font-mono text-xs text-[#00D9FF]">{selectedNode.data.ipAddress || "N/A"}</div>
                  </div>
                  <span className={`badge ${statusColorClass(selectedNode.data.status || "online")}`}>
                    {selectedNode.data.status || "online"}
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  {(selectedNode as any).device_id && (
                    <button onClick={() => navigate(`/devices/${(selectedNode as any).device_id}`)} className="btn-primary flex-1 py-1.5 text-xs">
                      Details
                    </button>
                  )}
                  <button onClick={handleDeleteNode} className="btn-secondary py-1.5 text-xs text-[#FF4D61]">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
