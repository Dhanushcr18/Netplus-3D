import React, { useMemo } from "react";
import { Radio, Route as RouteIcon, Send } from "lucide-react";
import { useNetworkStore } from "../store/useNetworkStore";
import { computeDijkstraPath } from "../utils/routing";
import CampusScene3D from "../components/CampusScene3D";

export default function RoutingLabPage() {
  const {
    topologyNodes,
    topologyEdges,
    routeSourceKey,
    routeTargetKey,
    routeMode,
    setRouteSourceKey,
    setRouteTargetKey,
    setRouteMode,
  } = useNetworkStore();

  const result = useMemo(() => {
    if (routeMode === "broadcast") {
      return {
        path: topologyNodes.map((n) => n.id),
        edgeIds: topologyEdges.map((e) => e.id),
        totalCostMs: 14,
        hops: 3,
        nextHopKey: "node-router",
        reachable: true,
      };
    }
    return computeDijkstraPath(topologyNodes, topologyEdges, routeSourceKey, routeTargetKey);
  }, [topologyNodes, topologyEdges, routeSourceKey, routeTargetKey, routeMode]);

  const nodeById = useMemo(
    () => Object.fromEntries(topologyNodes.map((n) => [n.id, n])),
    [topologyNodes]
  );

  const srcNode = nodeById[routeSourceKey];
  const dstNode = nodeById[routeTargetKey];
  const nextHopNode = result.nextHopKey ? nodeById[result.nextHopKey] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Network Routing Lab (Dijkstra)
          </h1>
          <p className="text-xs text-[#8B9BB4]">
            Module 1: Network Layer — IP forwarding, shortest-path routing, unicast vs broadcast (Simulated graph routes).
          </p>
        </div>
        <div className="flex rounded-lg border border-[#243754] bg-[#101827] p-0.5">
          <button
            onClick={() => setRouteMode("unicast")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              routeMode === "unicast" ? "bg-[#3185FF] text-white" : "text-[#8B9BB4]"
            }`}
          >
            <Send className="h-3.5 w-3.5" /> Unicast
          </button>
          <button
            onClick={() => setRouteMode("broadcast")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              routeMode === "broadcast" ? "bg-[#FFB547] text-[#080D18]" : "text-[#8B9BB4]"
            }`}
          >
            <Radio className="h-3.5 w-3.5" /> Broadcast
          </button>
        </div>
      </div>

      {/* Controls & Computed Path Stats */}
      <div className="card grid grid-cols-1 gap-4 p-4 md:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-[11px] text-[#8B9BB4]">Source Device</label>
          <select className="input-field text-xs" value={routeSourceKey} onChange={(e) => setRouteSourceKey(e.target.value)}>
            {topologyNodes.map((n) => (
              <option key={n.id} value={n.id}>{n.data.label} ({n.data.ipAddress || "WAN"})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[#8B9BB4]">Destination Device</label>
          <select
            className="input-field text-xs"
            value={routeTargetKey}
            disabled={routeMode === "broadcast"}
            onChange={(e) => setRouteTargetKey(e.target.value)}
          >
            {topologyNodes.map((n) => (
              <option key={n.id} value={n.id}>{n.data.label} ({n.data.ipAddress || "WAN"})</option>
            ))}
          </select>
        </div>
        <div className="rounded-lg bg-[#0D1524] p-2.5 text-xs">
          <div className="text-[#8B9BB4]">Next Hop</div>
          <div className="mt-0.5 font-mono font-semibold text-[#00D9FF]">
            {routeMode === "broadcast" ? "255.255.255.255" : nextHopNode?.data.ipAddress || "N/A"}
          </div>
        </div>
        <div className="rounded-lg bg-[#0D1524] p-2.5 text-xs">
          <div className="text-[#8B9BB4]">Hop Count</div>
          <div className="mt-0.5 font-mono font-semibold text-[#21D68B]">{result.hops} hops</div>
        </div>
        <div className="rounded-lg bg-[#0D1524] p-2.5 text-xs">
          <div className="text-[#8B9BB4]">Est. Path Delay</div>
          <div className="mt-0.5 font-mono font-semibold text-[#FFB547]">{result.totalCostMs} ms</div>
        </div>
      </div>

      {/* 3D Highlighted Route */}
      <CampusScene3D
        heightClass="h-[460px]"
        highlightedEdgeIds={result.edgeIds}
        highlightedNodeIds={result.path}
      />

      {/* Hop Sequence & Routing Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
            <RouteIcon className="h-4 w-4 text-[#00D9FF]" />
            Selected Path ({routeMode.toUpperCase()})
          </h2>
          {result.reachable ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {result.path.map((id, i) => {
                const n = nodeById[id];
                return (
                  <React.Fragment key={id}>
                    <div className="rounded-lg border border-[#00D9FF]/40 bg-[#0D1524] px-3 py-1.5">
                      <div className="font-semibold text-[#F4F7FC]">{n?.data.label || id}</div>
                      <div className="font-mono text-[10px] text-[#00D9FF]">{n?.data.ipAddress || "WAN"}</div>
                    </div>
                    {i < result.path.length - 1 && <span className="font-mono text-[#00D9FF]">→</span>}
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#FF4D61]">Destination unreachable through active links.</p>
          )}
          <div className="mt-3 font-mono text-[11px] text-[#8B9BB4]">
            SRC: {srcNode?.data.ipAddress || "N/A"} • DST:{" "}
            {routeMode === "broadcast" ? "192.168.1.255 (Broadcast)" : dstNode?.data.ipAddress || "N/A"}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-display text-sm font-semibold">Simulated Core Routing Table</h2>
          <table className="w-full text-left font-mono text-xs">
            <thead className="border-b border-[#1E2E45] text-[#8B9BB4]">
              <tr>
                <th className="pb-2">Destination</th>
                <th className="pb-2">Next Hop</th>
                <th className="pb-2">Interface</th>
                <th className="pb-2">Metric</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2E45]">
              <tr><td className="py-2">0.0.0.0/0</td><td className="text-[#00D9FF]">192.168.1.1</td><td>Gi0/0 (WAN)</td><td>10</td></tr>
              <tr><td className="py-2">192.168.1.0/24</td><td className="text-[#21D68B]">Directly connected</td><td>Gi0/1 (LAN)</td><td>0</td></tr>
              <tr><td className="py-2">192.168.1.10/32</td><td className="text-[#00D9FF]">192.168.1.2</td><td>Gi0/2 (DC)</td><td>2</td></tr>
              <tr><td className="py-2">192.168.1.101/32</td><td className="text-[#00D9FF]">192.168.1.3</td><td>Gi0/3 (Lab)</td><td>5</td></tr>
              <tr><td className="py-2">192.168.1.103/32</td><td className="text-[#00D9FF]">192.168.1.4</td><td>PoE1 (Wi-Fi)</td><td>12</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
