import React, { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../services/api";
import { formatBandwidth, formatBytes, formatTime } from "../utils/format";

const RANGES = [
  { key: "5m", label: "Last 5 Min" },
  { key: "1h", label: "Last Hour" },
  { key: "24h", label: "Last 24 Hours" },
  { key: "7d", label: "Last 7 Days" },
];

export default function TrafficAnalyticsPage() {
  const [range, setRange] = useState("1h");
  const [data, setData] = useState<any>(null);

  const loadTraffic = useCallback(async () => {
    const res = await api.get("/traffic", { params: { range } });
    setData(res.data);
  }, [range]);

  useEffect(() => {
    loadTraffic();
    const timer = setInterval(loadTraffic, 15000);
    return () => clearInterval(timer);
  }, [loadTraffic]);

  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-400">Loading traffic analytics...</div>;
  }

  const s = data.summary;
  const chartData = data.series.map((r: any) => ({
    time: formatTime(r.timestamp),
    upload: r.upload_kbps,
    download: r.download_kbps,
    util: r.utilization_percent,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Traffic Analytics</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Data Source: <span className="font-semibold uppercase text-cyan-400">{data.data_source}</span> • Mode: {data.monitoring_mode}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-200 p-1 dark:bg-navy-850">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                range === r.key
                  ? "bg-sky-600 text-white shadow"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-4">
          <div className="text-xs text-slate-500">Current Upload / Download</div>
          <div className="mt-1 text-lg font-bold text-sky-400">
            ↑ {formatBandwidth(s.current_upload_kbps)}
          </div>
          <div className="text-sm font-semibold text-cyan-400">
            ↓ {formatBandwidth(s.current_download_kbps)}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Peak Bandwidth</div>
          <div className="mt-1 text-lg font-bold">{formatBandwidth(s.peak_download_kbps)} ↓</div>
          <div className="text-xs text-slate-400">Upload peak: {formatBandwidth(s.peak_upload_kbps)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Data Transferred (Window)</div>
          <div className="mt-1 text-lg font-bold">{formatBytes(s.total_bytes_recv + s.total_bytes_sent)}</div>
          <div className="text-xs text-slate-400">
            Packets: {(s.total_packets_sent + s.total_packets_recv).toLocaleString()}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Avg Utilization</div>
          <div className="mt-1 text-2xl font-bold text-emerald-400">{s.avg_utilization_percent}%</div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-emerald-400" style={{ width: `${Math.min(100, s.avg_utilization_percent)}%` }} />
          </div>
        </div>
      </div>

      {/* Main Traffic Chart */}
      <div className="card p-5">
        <h2 className="mb-4 text-sm font-semibold">Bandwidth History ({range})</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: 8 }} />
              <Area type="monotone" dataKey="download" name="Download (kbps)" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.25} />
              <Area type="monotone" dataKey="upload" name="Upload (kbps)" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.25} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Device Breakdown */}
      <div className="card p-5">
        <h2 className="mb-4 text-sm font-semibold">Bandwidth Consumption by Device</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.by_device}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: 8 }} />
              <Bar dataKey="download_kbps" name="Download (kbps)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              <Bar dataKey="upload_kbps" name="Upload (kbps)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Real Local System Interfaces via psutil */}
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Local Host Interfaces (Live psutil)</h2>
            <p className="text-xs text-slate-500">Real OS interface counters collected directly from this server.</p>
          </div>
          <span className="badge bg-emerald-500/15 text-emerald-400">REAL PSUTIL</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-4">Interface</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">IPv4</th>
                <th className="py-2 pr-4">Speed</th>
                <th className="py-2 pr-4">Bytes Recv</th>
                <th className="py-2 pr-4">Bytes Sent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {(data.local_interfaces || []).map((iface: any) => (
                <tr key={iface.name}>
                  <td className="py-2 pr-4 font-mono font-medium">{iface.name}</td>
                  <td className="py-2 pr-4">
                    <span className={`badge ${iface.is_up ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-500/15 text-slate-400"}`}>
                      {iface.is_up ? "UP" : "DOWN"}
                    </span>
                  </td>
                  <td className="py-2 pr-4 font-mono">{iface.ip_address || "—"}</td>
                  <td className="py-2 pr-4">{iface.speed_mbps ? `${iface.speed_mbps} Mbps` : "Unknown"}</td>
                  <td className="py-2 pr-4 font-mono">{formatBytes(iface.bytes_recv)}</td>
                  <td className="py-2 pr-4 font-mono">{formatBytes(iface.bytes_sent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
