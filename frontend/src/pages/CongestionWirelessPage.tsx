import React, { useMemo, useState } from "react";
import { Gauge, Wifi } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import CampusScene3D from "../components/CampusScene3D";

export default function CongestionWirelessPage() {
  const [loadFactor, setLoadFactor] = useState(55);
  const [ssthresh, setSsthresh] = useState(16);

  // TCP Reno-inspired cwnd simulation (Slow Start -> Congestion Avoidance -> Drop)
  const cwndSeries = useMemo(() => {
    const data = [];
    let cwnd = 1;
    const dropRound = Math.max(8, Math.round(24 - loadFactor / 6));
    for (let r = 1; r <= 24; r++) {
      let phase = "Slow Start";
      if (r === dropRound) {
        cwnd = Math.max(1, Math.floor(cwnd / 2));
        phase = "Packet Loss / Backoff";
      } else if (cwnd < ssthresh && r < dropRound) {
        cwnd = Math.min(ssthresh, cwnd * 2);
        phase = "Slow Start";
      } else {
        cwnd = cwnd + 1;
        phase = "Congestion Avoidance";
      }
      data.push({ round: `RTT ${r}`, cwnd, ssthresh, phase });
    }
    return data;
  }, [loadFactor, ssthresh]);

  const statusText =
    loadFactor >= 80 ? "CONGESTED" : loadFactor >= 55 ? "MODERATE LOAD" : "OPTIMAL";
  const statusColor =
    loadFactor >= 80 ? "#FF4D61" : loadFactor >= 55 ? "#FFB547" : "#21D68B";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Congestion Control &amp; Wireless Coverage
        </h1>
        <p className="text-xs text-[#8B9BB4]">
          Modules 2 &amp; 3: TCP Slow Start / Congestion Avoidance simulator and Wi-Fi 6 campus access point coverage (Simulated values).
        </p>
      </div>

      {/* Congestion Simulator */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
              <Gauge className="h-4 w-4 text-[#00D9FF]" />
              Traffic Load Controls
            </h2>
            <span className="badge font-mono" style={{ backgroundColor: `${statusColor}22`, color: statusColor }}>
              {statusText}
            </span>
          </div>
          <div>
            <label className="flex justify-between text-xs text-[#8B9BB4]">
              <span>Campus Traffic Load</span>
              <span className="font-mono text-[#00D9FF]">{loadFactor}%</span>
            </label>
            <input type="range" min={10} max={98} value={loadFactor} onChange={(e) => setLoadFactor(Number(e.target.value))} className="mt-2 w-full accent-[#00D9FF]" />
          </div>
          <div>
            <label className="flex justify-between text-xs text-[#8B9BB4]">
              <span>TCP ssthresh (MSS)</span>
              <span className="font-mono text-[#3185FF]">{ssthresh}</span>
            </label>
            <input type="range" min={4} max={32} value={ssthresh} onChange={(e) => setSsthresh(Number(e.target.value))} className="mt-2 w-full accent-[#3185FF]" />
          </div>
          <div className="rounded-lg bg-[#0D1524] p-3 text-xs space-y-1">
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Est. Throughput</span><span className="font-mono text-[#21D68B]">{Math.max(12, 100 - Math.max(0, loadFactor - 60) * 1.4).toFixed(0)} Mbps</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Est. Packet Loss</span><span className="font-mono text-[#FFB547]">{loadFactor > 65 ? ((loadFactor - 65) * 0.25).toFixed(1) : "0.1"}%</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Queue Latency</span><span className="font-mono text-[#00D9FF]">{(12 + loadFactor * 0.85).toFixed(1)} ms</span></div>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-display text-sm font-semibold">
            TCP Congestion Window (cwnd) Evolution
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cwndSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2E45" />
                <XAxis dataKey="round" tick={{ fill: "#8B9BB4", fontSize: 10 }} />
                <YAxis tick={{ fill: "#8B9BB4", fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: "#101827", borderColor: "#243754", borderRadius: 8 }} />
                <Area type="monotone" dataKey="cwnd" name="cwnd (MSS)" stroke="#00D9FF" fill="#00D9FF" fillOpacity={0.25} strokeWidth={2} />
                <Area type="monotone" dataKey="ssthresh" name="ssthresh" stroke="#FFB547" fill="none" strokeDasharray="4 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Wireless Coverage Map */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
            <Wifi className="h-4 w-4 text-[#21D68B]" />
            Library Access Point (Sim)
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-[#8B9BB4]">SSID</span><span className="font-mono text-[#00D9FF]">CampusNet-WiFi6</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">IP Address</span><span className="font-mono">192.168.1.4</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Channel</span><span className="font-mono">36 (5 GHz, 80 MHz)</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Signal Strength</span><span className="font-mono text-[#21D68B]">-48 dBm (Excellent)</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Connected Clients</span><span className="font-mono">24 active (simulated)</span></div>
            <div className="flex justify-between"><span className="text-[#8B9BB4]">Utilization</span><span className="font-mono text-[#FFB547]">42%</span></div>
          </div>
          <p className="pt-2 text-[10px] text-[#8B9BB4]">
            Animated cyan rings in the 3D scene visualize the active wireless coverage footprint around the AP.
          </p>
        </div>

        <div className="lg:col-span-2">
          <CampusScene3D heightClass="h-[360px]" showWireless highlightedNodeIds={["node-lib-ap"]} />
        </div>
      </div>
    </div>
  );
}
