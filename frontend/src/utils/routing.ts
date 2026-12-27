import type { TopologyEdgeData, TopologyNodeData } from "../store/useNetworkStore";

export interface RouteResult {
  path: string[];
  edgeIds: string[];
  totalCostMs: number;
  hops: number;
  nextHopKey: string | null;
  reachable: boolean;
}

/**
 * Compute shortest routing path using Dijkstra's algorithm on the campus network graph.
 * Link weights represent estimated latency cost (fiber < ethernet < wireless < wan).
 */
export function computeDijkstraPath(
  nodes: TopologyNodeData[],
  edges: TopologyEdgeData[],
  sourceKey: string,
  targetKey: string
): RouteResult {
  if (!sourceKey || !targetKey) {
    return { path: [], edgeIds: [], totalCostMs: 0, hops: 0, nextHopKey: null, reachable: false };
  }
  if (sourceKey === targetKey) {
    return { path: [sourceKey], edgeIds: [], totalCostMs: 0, hops: 0, nextHopKey: sourceKey, reachable: true };
  }

  const adj: Record<string, Array<{ to: string; weight: number; edgeId: string }>> = {};
  for (const n of nodes) adj[n.id] = [];

  const weightFor = (e: TopologyEdgeData) => {
    const t = (e.data?.linkType || "ethernet").toLowerCase();
    const statusPenalty = e.data?.status === "offline" ? 9999 : e.data?.status === "warning" ? 25 : 0;
    const base = t === "fiber" ? 2 : t === "ethernet" ? 5 : t === "wireless" ? 12 : 18;
    return base + statusPenalty;
  };

  for (const e of edges) {
    if (!adj[e.source]) adj[e.source] = [];
    if (!adj[e.target]) adj[e.target] = [];
    const w = weightFor(e);
    adj[e.source].push({ to: e.target, weight: w, edgeId: e.id });
    adj[e.target].push({ to: e.source, weight: w, edgeId: e.id });
  }

  const dist: Record<string, number> = {};
  const prev: Record<string, { node: string; edgeId: string } | null> = {};
  const unvisited = new Set(Object.keys(adj));

  for (const k of unvisited) {
    dist[k] = Infinity;
    prev[k] = null;
  }
  if (!(sourceKey in dist)) {
    return { path: [], edgeIds: [], totalCostMs: 0, hops: 0, nextHopKey: null, reachable: false };
  }
  dist[sourceKey] = 0;

  while (unvisited.size > 0) {
    let current: string | null = null;
    let best = Infinity;
    for (const u of unvisited) {
      if (dist[u] < best) {
        best = dist[u];
        current = u;
      }
    }
    if (!current || best === Infinity || current === targetKey) break;
    unvisited.delete(current);

    for (const neighbor of adj[current] || []) {
      if (!unvisited.has(neighbor.to)) continue;
      const alt = dist[current] + neighbor.weight;
      if (alt < dist[neighbor.to]) {
        dist[neighbor.to] = alt;
        prev[neighbor.to] = { node: current, edgeId: neighbor.edgeId };
      }
    }
  }

  if (dist[targetKey] === Infinity || dist[targetKey] >= 9000) {
    return { path: [], edgeIds: [], totalCostMs: 0, hops: 0, nextHopKey: null, reachable: false };
  }

  const path: string[] = [];
  const edgeIds: string[] = [];
  let cur: string | null = targetKey;
  while (cur) {
    path.unshift(cur);
    const p: { node: string; edgeId: string } | null = prev[cur];
    if (p) {
      edgeIds.unshift(p.edgeId);
      cur = p.node;
    } else {
      cur = null;
    }
  }

  return {
    path,
    edgeIds,
    totalCostMs: dist[targetKey],
    hops: Math.max(0, path.length - 1),
    nextHopKey: path.length > 1 ? path[1] : path[0],
    reachable: true,
  };
}
