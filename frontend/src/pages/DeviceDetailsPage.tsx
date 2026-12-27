import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Activity } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../services/api";
import type { Device } from "../types";
import { formatDateTime, formatTime, statusColorClass } from "../utils/format";

export default function DeviceDetailsPage() {
  const { id } = useParams();
  const [device, setDevice] = useState<Device | null>(null);
  const [interfaces, setInterfaces] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [traffic, setTraffic] = useState<any[]>([]);
  const [pingMsg, setPingMsg] = useState<string | null>(null);

  useEffect(() => {
    api.get(`/devices/${id}`).then((res) => {
      setDevice(res.data.device);
      setInterfaces(res.data.interfaces || []);
      setHistory(res.data.monitoring_history || []);
      setTraffic(res.data.traffic_history || []);
    });
  }, [id]);

  const handlePing = async () => {
    if (!device) return;
    setPingMsg("Running ICMP probe...");
    const res = await api.post(`/devices/${device.id}/ping`);
    const r = res.data;
    setPingMsg(
      r.reachable
        ? `Reply from ${r.ip_address}: latency=${r.latency_ms ?? "N/A"}ms loss=${r.packet_loss}%`
        : `Unreachable: ${r.error || "timeout"}`
    );
  };

  if (!device) {
    return <div className="p-8 text-center text-sm text-slate-400">Loading device profile...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/devices" className="btn-secondary px-2.5 py-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold">{device.name}</h1>
              <span className={`badge ${statusColorClass(device.status)}`}>{device.status}</span>
              {device.is_simulated && (
                <span className="badge bg-amber-500/15 text-amber-400">Simulated</span>
              )}
            </div>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {device.hostname} • {device.ip_address} • {device.device_type}
            </p>
          </div>
        </div>
        <button onClick={handlePing} className="btn-primary">
          <Activity className="h-4 w-4" />
          Run ICMP Ping
        </button>
      </div>

      {pingMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2 font-mono text-xs text-sky-300">
          {pingMsg}
        </div>
      )}

      {/* Specs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="card p-4">
          <div className="text-xs text-slate-500">Latency</div>
          <div className="mt-1 text-xl font-bold">{device.last_latency_ms ?? "N/A"} {device.last_latency_ms !== null ? "ms" : ""}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Packet Loss</div>
          <div className="mt-1 text-xl font-bold">{device.last_packet_loss ?? "N/A"}{device.last_packet_loss !== null ? "%" : ""}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">CPU Usage</div>
          <div className="mt-1 text-xl font-bold">{device.last_cpu_percent !== null ? `${device.last_cpu_percent}%` : "Not exposed"}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Memory Usage</div>
          <div className="mt-1 text-xl font-bold">{device.last_memory_percent !== null ? `${device.last_memory_percent}%` : "Not exposed"}</div>
        </div>
      </div>

      {/* Metadata */}
      <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-3 text-xs">
        <div><span className="text-slate-500">MAC Address:</span> <span className="font-mono">{device.mac_address || "N/A"}</span></div>
        <div><span className="text-slate-500">Location:</span> {device.location}</div>
        <div><span className="text-slate-500">Department:</span> {device.department}</div>
        <div><span className="text-slate-500">Vendor:</span> {device.vendor || "Unknown"}</div>
        <div><span className="text-slate-500">OS / Firmware:</span> {device.os_info || "Unknown"}</div>
        <div><span className="text-slate-500">Last Seen:</span> {formatDateTime(device.last_seen)}</div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Connectivity &amp; Latency History</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history.map((h) => ({ time: formatTime(h.timestamp), latency: h.latency_ms }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: 8 }} />
                <Line type="monotone" dataKey="latency" name="Latency (ms)" stroke="#38bdf8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Device Traffic Statistics (kbps)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={traffic.map((t) => ({ time: formatTime(t.timestamp), upload: t.upload_kbps, download: t.download_kbps }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: 8 }} />
                <Area type="monotone" dataKey="download" name="Download" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.2} />
                <Area type="monotone" dataKey="upload" name="Upload" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interfaces */}
      <div className="card p-5">
        <h2 className="mb-3 text-sm font-semibold">Known Interfaces</h2>
        {interfaces.length === 0 ? (
          <p className="text-xs text-slate-500">No interface records reported for this device.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-2">Interface</th>
                  <th className="pb-2">IP</th>
                  <th className="pb-2">MAC</th>
                  <th className="pb-2">Speed</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {interfaces.map((iface) => (
                  <tr key={iface.id}>
                    <td className="py-2 font-mono">{iface.name}</td>
                    <td className="py-2 font-mono">{iface.ip_address || "N/A"}</td>
                    <td className="py-2 font-mono">{iface.mac_address || "N/A"}</td>
                    <td className="py-2">{iface.speed_mbps ? `${iface.speed_mbps} Mbps` : "Unknown"}</td>
                    <td className="py-2 uppercase">{iface.status}</td>
                    <td className="py-2">{iface.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
