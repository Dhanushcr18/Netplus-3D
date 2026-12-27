import React, { useState } from "react";
import { Play, Zap } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../services/api";

export default function TcpUdpLabPage() {
  const [packetSize, setPacketSize] = useState(512);
  const [latencyMs, setLatencyMs] = useState(35);
  const [lossPct, setLossPct] = useState(12);
  const [rate, setRate] = useState(10);
  const [step, setStep] = useState(0);
  const [realBench, setRealBench] = useState<any>(null);
  const [runningReal, setRunningReal] = useState(false);

  const handshakeSteps = [
    { dir: "→", label: "SYN", detail: "Client sends SYN (seq=100)", color: "#3185FF" },
    { dir: "←", label: "SYN-ACK", detail: "Server replies SYN-ACK (seq=300, ack=101)", color: "#00D9FF" },
    { dir: "→", label: "ACK", detail: "Client sends ACK (ack=301) — Connection established", color: "#21D68B" },
    { dir: "→", label: "DATA + SEQ", detail: `Payload ${packetSize}B sent reliably (${latencyMs}ms RTT)`, color: "#00D9FF" },
    { dir: "←", label: "ACK", detail: "Receiver confirms delivery; lost packets retransmitted", color: "#21D68B" },
  ];

  const simChart = [
    {
      metric: "Header (B)",
      TCP: 20,
      UDP: 8,
    },
    {
      metric: "Delivered (%)",
      TCP: 100,
      UDP: Math.max(0, 100 - lossPct),
    },
    {
      metric: "Eff. Delay (ms)",
      TCP: Math.round(latencyMs * (1 + lossPct / 60)),
      UDP: latencyMs,
    },
  ];

  const runRealSocketTest = async () => {
    setRunningReal(true);
    try {
      const res = await api.post("/diagnostics/tcp-udp", { packets: Math.min(80, rate * 5) });
      setRealBench(res.data);
    } finally {
      setRunningReal(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            TCP vs UDP Transport Lab
          </h1>
          <p className="text-xs text-[#8B9BB4]">
            Module 2: Transport Layer — Compare 3-way handshake reliability (TCP) vs low-overhead datagrams (UDP).
          </p>
        </div>
        <button onClick={runRealSocketTest} disabled={runningReal} className="btn-primary">
          <Zap className="h-4 w-4" />
          {runningReal ? "Running Real Sockets..." : "Run Real Loopback Test"}
        </button>
      </div>

      {/* Controls */}
      <div className="card grid grid-cols-2 gap-4 p-5 lg:grid-cols-4">
        <div>
          <label className="flex justify-between text-xs text-[#8B9BB4]">
            <span>Packet Size</span><span className="font-mono text-[#00D9FF]">{packetSize} B</span>
          </label>
          <input type="range" min={64} max={1500} step={64} value={packetSize} onChange={(e) => setPacketSize(Number(e.target.value))} className="mt-2 w-full accent-[#00D9FF]" />
        </div>
        <div>
          <label className="flex justify-between text-xs text-[#8B9BB4]">
            <span>Network Latency</span><span className="font-mono text-[#00D9FF]">{latencyMs} ms</span>
          </label>
          <input type="range" min={5} max={200} value={latencyMs} onChange={(e) => setLatencyMs(Number(e.target.value))} className="mt-2 w-full accent-[#3185FF]" />
        </div>
        <div>
          <label className="flex justify-between text-xs text-[#8B9BB4]">
            <span>Packet Loss (Sim)</span><span className="font-mono text-[#FFB547]">{lossPct}%</span>
          </label>
          <input type="range" min={0} max={45} value={lossPct} onChange={(e) => setLossPct(Number(e.target.value))} className="mt-2 w-full accent-[#FFB547]" />
        </div>
        <div>
          <label className="flex justify-between text-xs text-[#8B9BB4]">
            <span>Tx Rate</span><span className="font-mono text-[#21D68B]">{rate} pkt/s</span>
          </label>
          <input type="range" min={2} max={20} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="mt-2 w-full accent-[#21D68B]" />
        </div>
      </div>

      {/* Handshake Visualizer + Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold">TCP Three-Way Handshake &amp; Flow</h2>
            <button onClick={() => setStep((s) => (s + 1) % (handshakeSteps.length + 1))} className="btn-secondary py-1 text-xs">
              <Play className="h-3.5 w-3.5" /> {step === 0 ? "Start" : step >= handshakeSteps.length ? "Reset" : "Next Step"}
            </button>
          </div>
          <div className="space-y-2.5">
            {handshakeSteps.map((st, idx) => {
              const active = idx < step;
              return (
                <div
                  key={st.label}
                  className={`flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs transition ${
                    active ? "border-[#00D9FF]/50 bg-[#0D1524]" : "border-[#1E2E45] opacity-40"
                  }`}
                >
                  <span className="font-mono text-base font-bold" style={{ color: st.color }}>{st.dir}</span>
                  <div className="flex-1">
                    <div className="font-mono font-bold" style={{ color: st.color }}>{st.label}</div>
                    <div className="text-[#8B9BB4]">{st.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-[#8B9BB4]">
            UDP skips the handshake entirely — datagrams are sent immediately with no ACK or retransmission.
          </p>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-display text-sm font-semibold">Protocol Comparison (Simulated Parameters)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={simChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2E45" />
                <XAxis dataKey="metric" tick={{ fill: "#8B9BB4", fontSize: 11 }} />
                <YAxis tick={{ fill: "#8B9BB4", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#101827", borderColor: "#243754", borderRadius: 8 }} />
                <Bar dataKey="TCP" fill="#3185FF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="UDP" fill="#00D9FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {realBench && (
            <div className="mt-4 rounded-lg border border-[#21D68B]/30 bg-[#21D68B]/10 p-3 font-mono text-[11px] text-[#F4F7FC]">
              <div className="mb-1 font-semibold text-[#21D68B]">REAL PYTHON SOCKET RESULT ({realBench.target})</div>
              <div>TCP: {realBench.tcp.delivered}/{realBench.packets_sent} delivered • {realBench.tcp.elapsed_ms} ms • 20B hdr</div>
              <div>UDP: {realBench.udp.delivered}/{realBench.packets_sent} delivered • {realBench.udp.elapsed_ms} ms • 8B hdr</div>
            </div>
          )}
        </div>
      </div>

      {/* Comparison Table */}
      <div className="card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1E2E45] bg-[#101827] uppercase text-[#8B9BB4]">
            <tr>
              <th className="px-4 py-3">Feature</th>
              <th className="px-4 py-3 text-[#3185FF]">TCP (Transmission Control Protocol)</th>
              <th className="px-4 py-3 text-[#00D9FF]">UDP (User Datagram Protocol)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2E45]">
            <tr><td className="px-4 py-2.5 font-medium">Connection</td><td className="px-4 py-2.5">Connection-oriented (3-way handshake)</td><td className="px-4 py-2.5">Connectionless</td></tr>
            <tr><td className="px-4 py-2.5 font-medium">Reliability</td><td className="px-4 py-2.5">Guaranteed, ACK &amp; retransmission</td><td className="px-4 py-2.5">Best-effort (no ACKs)</td></tr>
            <tr><td className="px-4 py-2.5 font-medium">Header Size</td><td className="px-4 py-2.5 font-mono">20 bytes (min)</td><td className="px-4 py-2.5 font-mono">8 bytes</td></tr>
            <tr><td className="px-4 py-2.5 font-medium">Campus Use Cases</td><td className="px-4 py-2.5">HTTP/HTTPS, SSH, ERP, File Transfer</td><td className="px-4 py-2.5">VoIP, Live Video, DNS, SNMP</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
