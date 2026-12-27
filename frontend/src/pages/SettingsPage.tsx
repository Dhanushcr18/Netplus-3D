import React, { useEffect, useState } from "react";
import { Activity, Radar, Save, Shield, Zap } from "lucide-react";
import api from "../services/api";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [tcpUdpResult, setTcpUdpResult] = useState<any>(null);
  const [traceTarget, setTraceTarget] = useState("127.0.0.1");
  const [traceResult, setTraceResult] = useState<any>(null);
  const [discoveryResult, setDiscoveryResult] = useState<any>(null);
  const [diagBusy, setDiagBusy] = useState("");

  useEffect(() => {
    api.get("/settings").then((res) => setSettings(res.data.settings || {}));
  }, []);

  const updateField = (k: string, v: string) => setSettings((prev) => ({ ...prev, [k]: v }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      await api.put("/settings", settings);
      setMessage("Settings saved successfully.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const runTcpUdp = async () => {
    setDiagBusy("tcpudp");
    try {
      const res = await api.post("/diagnostics/tcp-udp", { packets: 50 });
      setTcpUdpResult(res.data);
    } finally {
      setDiagBusy("");
    }
  };

  const runTraceroute = async () => {
    setDiagBusy("trace");
    try {
      const res = await api.post("/diagnostics/traceroute", { target: traceTarget });
      setTraceResult(res.data);
    } finally {
      setDiagBusy("");
    }
  };

  const runDiscovery = async () => {
    setDiagBusy("discover");
    try {
      const res = await api.post("/diagnostics/discover");
      setDiscoveryResult(res.data);
    } catch (err: any) {
      setDiscoveryResult({ error: err?.response?.data?.error || "Discovery blocked." });
    } finally {
      setDiagBusy("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Settings &amp; Network Labs</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Switch between simulation and live monitoring, tune alert thresholds, and run Computer Networks diagnostics.
        </p>
      </div>

      <form onSubmit={handleSave} className="card space-y-5 p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="h-4 w-4 text-cyan-400" />
            Monitoring Engine Configuration
          </h2>
          {message && <span className="text-xs text-emerald-400">{message}</span>}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Monitoring Mode</label>
            <select
              className="input-field"
              value={settings.monitoring_mode || "simulation"}
              onChange={(e) => updateField("monitoring_mode", e.target.value)}
            >
              <option value="simulation">Simulation Mode (Demo Data)</option>
              <option value="live">Live Mode (psutil + ICMP Ping)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Polling Interval (seconds)</label>
            <input
              type="number"
              min={3}
              max={3600}
              className="input-field"
              value={settings.polling_interval_seconds || "10"}
              onChange={(e) => updateField("polling_interval_seconds", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Campus Display Name</label>
            <input
              className="input-field"
              value={settings.campus_name || "Smart Campus Network"}
              onChange={(e) => updateField("campus_name", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Latency Warning (ms)</label>
            <input
              type="number"
              className="input-field"
              value={settings.latency_warning_ms || "80"}
              onChange={(e) => updateField("latency_warning_ms", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Packet Loss Warning (%)</label>
            <input
              type="number"
              className="input-field"
              value={settings.packet_loss_warning_pct || "5"}
              onChange={(e) => updateField("packet_loss_warning_pct", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Bandwidth Congestion Warning (%)</label>
            <input
              type="number"
              className="input-field"
              value={settings.bandwidth_warning_pct || "80"}
              onChange={(e) => updateField("bandwidth_warning_pct", e.target.value)}
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs text-slate-400">
              Authorized Discovery Subnet (CIDR — leave empty to disable scanning)
            </label>
            <input
              className="input-field font-mono"
              placeholder="e.g. 192.168.1.0/28"
              value={settings.authorized_discovery_subnet || ""}
              onChange={(e) => updateField("authorized_discovery_subnet", e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Configuration"}
          </button>
        </div>
      </form>

      {/* Advanced CN Lab Tools */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* TCP vs UDP Benchmark */}
        <div className="card p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Zap className="h-4 w-4 text-sky-400" />
            TCP vs UDP Comparison
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Real loopback socket test demonstrating header overhead, reliability, and latency.
          </p>
          <button onClick={runTcpUdp} disabled={diagBusy === "tcpudp"} className="btn-secondary mt-3 w-full text-xs">
            {diagBusy === "tcpudp" ? "Benchmarking..." : "Run Loopback Benchmark"}
          </button>
          {tcpUdpResult && (
            <div className="mt-3 space-y-2 rounded-lg bg-navy-850 p-3 font-mono text-[11px]">
              <div className="text-sky-400">TCP: {tcpUdpResult.tcp.delivered}/{tcpUdpResult.packets_sent} delivered • {tcpUdpResult.tcp.elapsed_ms} ms • 20B hdr</div>
              <div className="text-cyan-400">UDP: {tcpUdpResult.udp.delivered}/{tcpUdpResult.packets_sent} delivered • {tcpUdpResult.udp.elapsed_ms} ms • 8B hdr</div>
            </div>
          )}
        </div>

        {/* Traceroute */}
        <div className="card p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Activity className="h-4 w-4 text-cyan-400" />
            Routing Path Traceroute
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Trace Layer-3 forwarding hops to a target IP address.
          </p>
          <div className="mt-3 flex gap-2">
            <input className="input-field font-mono text-xs" value={traceTarget} onChange={(e) => setTraceTarget(e.target.value)} />
            <button onClick={runTraceroute} disabled={diagBusy === "trace"} className="btn-secondary text-xs">
              Trace
            </button>
          </div>
          {traceResult && (
            <div className="mt-3 max-h-36 overflow-y-auto rounded-lg bg-navy-850 p-3 font-mono text-[11px] text-slate-300">
              {traceResult.error ? (
                <div className="text-amber-400">{traceResult.error}</div>
              ) : traceResult.hops?.length ? (
                traceResult.hops.map((h: any) => (
                  <div key={h.hop}>Hop {h.hop}: {h.detail}</div>
                ))
              ) : (
                <div>No hops returned.</div>
              )}
            </div>
          )}
        </div>

        {/* Authorized Discovery */}
        <div className="card p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Radar className="h-4 w-4 text-emerald-400" />
            Authorized Subnet Discovery
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Only scans the CIDR explicitly saved in Authorized Discovery Subnet above.
          </p>
          <button onClick={runDiscovery} disabled={diagBusy === "discover"} className="btn-secondary mt-3 w-full text-xs">
            {diagBusy === "discover" ? "Scanning..." : "Scan Authorized Subnet"}
          </button>
          {discoveryResult && (
            <div className="mt-3 rounded-lg bg-navy-850 p-3 text-[11px]">
              {discoveryResult.error ? (
                <div className="text-amber-400">{discoveryResult.error}</div>
              ) : (
                <div className="space-y-1 text-slate-300">
                  <div>Scanned {discoveryResult.scanned_hosts} hosts in <span className="font-mono">{discoveryResult.authorized_subnet}</span></div>
                  <div className="text-emerald-400">Found {discoveryResult.discovered?.length || 0} reachable hosts.</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
