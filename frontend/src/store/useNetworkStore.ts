import { create } from "zustand";
import api from "../services/api";
import type { DashboardStats, Device, MonitoringStatus, NetworkAlert } from "../types";

export interface TopologyNodeData {
  id: string;
  db_id?: number;
  device_id?: number | null;
  position: { x: number; y: number };
  data: {
    label: string;
    nodeType: string;
    ipAddress?: string | null;
    status: string;
    latencyMs?: number | null;
    deviceType?: string;
    location?: string;
    layer?: string;
    isSimulated?: boolean;
  };
}

export interface TopologyEdgeData {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
  data?: {
    linkType?: string;
    bandwidthMbps?: number;
    status?: string;
  };
}

interface NetworkState {
  stats: DashboardStats | null;
  devices: Device[];
  alerts: NetworkAlert[];
  topologyNodes: TopologyNodeData[];
  topologyEdges: TopologyEdgeData[];
  monitoringStatus: MonitoringStatus | null;

  // Interactive 3D & UI state
  selectedDeviceId: number | null;
  selectedNodeKey: string | null;
  packetsPaused: boolean;
  reducedMotion: boolean;
  topologyMode: "2d" | "3d";
  routeSourceKey: string;
  routeTargetKey: string;
  routeMode: "unicast" | "broadcast";

  // Actions
  fetchAll: () => Promise<void>;
  fetchStats: () => Promise<void>;
  fetchDevices: () => Promise<void>;
  fetchTopology: () => Promise<void>;
  fetchAlerts: () => Promise<void>;
  setSelectedDeviceId: (id: number | null) => void;
  setSelectedNodeKey: (key: string | null) => void;
  togglePackets: () => void;
  toggleReducedMotion: () => void;
  setTopologyMode: (mode: "2d" | "3d") => void;
  setRouteSourceKey: (key: string) => void;
  setRouteTargetKey: (key: string) => void;
  setRouteMode: (mode: "unicast" | "broadcast") => void;
}

export const useNetworkStore = create<NetworkState>((set, get) => ({
  stats: null,
  devices: [],
  alerts: [],
  topologyNodes: [],
  topologyEdges: [],
  monitoringStatus: null,

  selectedDeviceId: null,
  selectedNodeKey: null,
  packetsPaused: false,
  reducedMotion: false,
  topologyMode: "3d",
  routeSourceKey: "node-lab-pc1",
  routeTargetKey: "node-admin-server",
  routeMode: "unicast",

  fetchAll: async () => {
    await Promise.allSettled([
      get().fetchStats(),
      get().fetchDevices(),
      get().fetchTopology(),
      get().fetchAlerts(),
    ]);
  },

  fetchStats: async () => {
    const [statsRes, statusRes] = await Promise.all([
      api.get("/dashboard/stats"),
      api.get("/monitoring/status"),
    ]);
    set({ stats: statsRes.data, monitoringStatus: statusRes.data });
  },

  fetchDevices: async () => {
    const res = await api.get("/devices");
    set({ devices: res.data.devices || [] });
  },

  fetchTopology: async () => {
    const res = await api.get("/topology");
    set({
      topologyNodes: res.data.nodes || [],
      topologyEdges: res.data.edges || [],
    });
  },

  fetchAlerts: async () => {
    const res = await api.get("/alerts");
    set({ alerts: res.data.alerts || [] });
  },

  setSelectedDeviceId: (id) => set({ selectedDeviceId: id }),
  setSelectedNodeKey: (key) => set({ selectedNodeKey: key }),
  togglePackets: () => set((s) => ({ packetsPaused: !s.packetsPaused })),
  toggleReducedMotion: () => set((s) => ({ reducedMotion: !s.reducedMotion })),
  setTopologyMode: (mode) => set({ topologyMode: mode }),
  setRouteSourceKey: (key) => set({ routeSourceKey: key }),
  setRouteTargetKey: (key) => set({ routeTargetKey: key }),
  setRouteMode: (mode) => set({ routeMode: mode }),
}));
