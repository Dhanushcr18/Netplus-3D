import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Gauge,
  Server,
  Shield,
  WifiOff,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useNetworkStore } from "../store/useNetworkStore";
import CampusScene3D from "../components/CampusScene3D";
import AnimatedNumber from "../components/AnimatedNumber";
import {
  formatDateTime,
  formatTime,
  severityColorClass,
} from "../utils/format";

export default function OverviewPage() {
  const { stats, alerts, monitoringStatus } = useNetworkStore();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !stats) return;
    gsap.fromTo(
      containerRef.current.querySelectorAll(".np-kpi-card"),
      { y: 16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: "power2.out" }
    );
  }, [Boolean(stats)]);

  if (!stats) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[#8B9BB4]">
        Initializing NETPULSE 3D digital twin...
      </div>
    );
  }

  const s = stats.summary;
  const trafficChartData = stats.traffic_series.map((t) => ({
    time: formatTime(t.timestamp),
    upload: t.upload_kbps,
    download: t.download_kbps,
  }));
  const sparkData = stats.latency_history.map((l) => ({
    time: formatTime(l.timestamp),
    v: l.avg_latency_ms,
  }));
  const latencyLossData = stats.latency_history.map((l) => ({
    time: formatTime(l.timestamp),
    latency: l.avg_latency_ms,
    packetLoss: l.avg_packet_loss ?? 0,
  }));

  const cards = [
    {
      label: "Total Devices",
      num: s.total_devices,
      decimals: 0,
      suffix: "",
      change: "+100% mapped",
      icon: Server,
      accent: "#3185FF",
    },
    {
      label: "Active Devices",
      num: s.active_devices,
      decimals: 0,
      suffix: "",
      change: `${s.online_devices} nominal`,
      icon: CheckCircle2,
      accent: "#21D68B",
    },
    {
      label: "Offline Devices",
      num: s.offline_devices,
      decimals: 0,
      suffix: "",
      change: s.offline_devices > 0 ? "Action needed" : "Zero outages",
      icon: WifiOff,
      accent: s.offline_devices > 0 ? "#FF4D61" : "#8B9BB4",
    },
    {
      label: "Network Bandwidth",
      num: s.total_bandwidth_kbps / 1000,
      decimals: 2,
      suffix: " Mbps",
      change: stats.data_source.toUpperCase(),
      icon: Activity,
      accent: "#00D9FF",
    },
    {
      label: "Avg Latency",
      num: s.avg_latency_ms,
      decimals: 1,
      suffix: " ms",
      change: s.avg_latency_ms > 80 ? "Elevated" : "Healthy RTT",
      icon: Gauge,
      accent: s.avg_latency_ms > 80 ? "#FFB547" : "#3185FF",
    },
    {
      label: "Network Uptime",
      num: s.availability_percent,
      decimals: 1,
      suffix: "%",
      change: `Score ${s.health_score}/100`,
      icon: Shield,
      accent: "#21D68B",
    },
  ];

  return (
    <div ref={containerRef} className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F7FC]">
            Operations Center
          </h1>
          <p className="mt-0.5 text-xs text-[#8B9BB4]">
            See Your Network. Control Your Campus. • Last sync:{" "}
            <span className="font-mono text-[#F4F7FC]">{formatDateTime(stats.last_update)}</span>{" "}
            • Source:{" "}
            <span
              className={`font-mono font-semibold ${
                stats.monitoring_mode === "simulation" ? "text-[#FFB547]" : "text-[#21D68B]"
              }`}
            >
              {stats.monitoring_mode === "simulation" ? "DEMO SIMULATION" : "LIVE PROBE"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/3d-network" className="btn-primary">
            <Box className="h-4 w-4" />
            Fullscreen 3D Twin
          </Link>
          <Link to="/routing-lab" className="btn-secondary">
            Routing Lab
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Animated KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 2xl:grid-cols-6">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="np-kpi-card card group relative overflow-hidden p-4 transition hover:border-[#00D9FF]/50"
            >
              <div
                className="absolute inset-x-0 top-0 h-[2px] opacity-80"
                style={{ background: `linear-gradient(90deg, ${c.accent}, transparent)` }}
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#8B9BB4]">{c.label}</span>
                <Icon className="h-4 w-4" style={{ color: c.accent }} />
              </div>
              <div className="mt-2 text-xl font-bold text-[#F4F7FC]">
                <AnimatedNumber value={c.num} decimals={c.decimals} suffix={c.suffix} />
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[10px] font-medium" style={{ color: c.accent }}>
                  {c.change}
                </span>
                <div className="h-5 w-14 opacity-70">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData.slice(-8)}>
                      <Line type="monotone" dataKey="v" stroke={c.accent} strokeWidth={1.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Immersive 3D Campus Hero */}
      <div className="card overflow-hidden p-1.5 glow-border">
        <CampusScene3D heightClass="h-[420px] sm:h-[470px]" compact />
      </div>

      {/* Live Telemetry & Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold">Live Bandwidth Stream</h2>
              <p className="text-xs text-[#8B9BB4]">
                Shared data source ({stats.data_source}) synchronized with 3D packet engine
              </p>
            </div>
            <Link to="/traffic" className="text-xs font-medium text-[#00D9FF] hover:underline">
              Analytics →
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trafficChartData}>
                <defs>
                  <linearGradient id="npDl" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00D9FF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00D9FF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="npUl" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3185FF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3185FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2E45" />
                <XAxis dataKey="time" tick={{ fill: "#8B9BB4", fontSize: 10 }} />
                <YAxis tick={{ fill: "#8B9BB4", fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: "#101827", borderColor: "#243754", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="download" name="Download (kbps)" stroke="#00D9FF" fill="url(#npDl)" strokeWidth={2} />
                <Area type="monotone" dataKey="upload" name="Upload (kbps)" stroke="#3185FF" fill="url(#npUl)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1E2E45] px-5 py-3.5">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
              <AlertTriangle className="h-4 w-4 text-[#FFB547]" />
              Live Alerts
            </h2>
            <Link to="/alerts" className="text-xs text-[#00D9FF] hover:underline">
              Manage →
            </Link>
          </div>
          <div className="divide-y divide-[#1E2E45] max-h-[270px] overflow-y-auto">
            {alerts.slice(0, 5).map((a) => (
              <div key={a.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F4F7FC]">{a.title}</span>
                  <span className={`badge shrink-0 ${severityColorClass(a.severity)}`}>{a.severity}</span>
                </div>
                <p className="mt-1 text-[11px] text-[#8B9BB4] line-clamp-2">{a.description}</p>
                <div className="mt-1 font-mono text-[10px] text-[#8B9BB4]">
                  {a.device_name} • {monitoringStatus?.mode === "simulation" ? "SIM" : "LIVE"}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Latency & Packet Loss Trend */}
      <div className="card p-5">
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold">Latency &amp; Packet Loss Trend</h2>
            <p className="text-xs text-[#8B9BB4]">
              Average campus RTT (ms) and packet loss (%) across monitored devices
            </p>
          </div>
          <Link to="/traffic" className="text-xs font-medium text-[#00D9FF] hover:underline">
            Full Breakdown →
          </Link>
        </div>
        <div className="h-60">
          {latencyLossData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={latencyLossData}>
                <defs>
                  <linearGradient id="npLat" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFB547" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#FFB547" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2E45" />
                <XAxis dataKey="time" tick={{ fill: "#8B9BB4", fontSize: 10 }} />
                <YAxis
                  yAxisId="lat"
                  tick={{ fill: "#FFB547", fontSize: 10 }}
                  unit=" ms"
                />
                <YAxis
                  yAxisId="loss"
                  orientation="right"
                  tick={{ fill: "#FF4D61", fontSize: 10 }}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#101827",
                    borderColor: "#243754",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  yAxisId="lat"
                  type="monotone"
                  dataKey="latency"
                  name="Avg Latency (ms)"
                  stroke="#FFB547"
                  fill="url(#npLat)"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="loss"
                  type="monotone"
                  dataKey="packetLoss"
                  name="Avg Packet Loss (%)"
                  stroke="#FF4D61"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#FF4D61" }}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-[#8B9BB4]">
              No latency or packet loss records yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
