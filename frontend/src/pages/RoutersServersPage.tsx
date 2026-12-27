import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Server } from "lucide-react";
import api from "../services/api";
import { useNetworkStore } from "../store/useNetworkStore";
import ServerRack3D from "../components/ServerRack3D";
import CircularGauge from "../components/CircularGauge";
import type { Device } from "../types";
import { formatDateTime, statusColorClass } from "../utils/format";

export default function RoutersServersPage() {
  const { devices, monitoringStatus, fetchAll } = useNetworkStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [polling, setPolling] = useState(false);

  const infra = devices.filter((d) => ["Router", "Switch", "Server"].includes(d.device_type));
  const selected: Device | null =
    infra.find((d) => d.id === selectedId) || infra[0] || null;

  useEffect(() => {
    if (!selectedId && infra.length > 0) setSelectedId(infra[0].id);
  }, [infra, selectedId]);

  const runPoll = async () => {
    setPolling(true);
    try {
      await api.post("/monitoring/poll");
      await fetchAll();
    } finally {
      setPolling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Router &amp; Server Monitoring
          </h1>
          <p className="text-xs text-[#8B9BB4]">
            Interactive 3D rack enclosure with circular telemetry gauges (CPU/RAM shown only when exposed).
          </p>
        </div>
        <button onClick={runPoll} disabled={polling} className="btn-primary">
          <RefreshCw className={`h-4 w-4 ${polling ? "animate-spin" : ""}`} />
          Poll Infrastructure
        </button>
      </div>

      {/* 3D Server Rack + Focused Device Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="card p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold">3D Server &amp; Core Rack</h2>
            <span className="font-mono text-[10px] text-[#8B9BB4]">
              Click any blade to inspect
            </span>
          </div>
          <ServerRack3D
            devices={infra}
            selectedId={selected?.id ?? null}
            onSelect={(d) => setSelectedId(d.id)}
          />
        </div>

        <div className="card flex flex-col justify-between p-5 lg:col-span-2">
          {selected ? (
            <>
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3185FF]/15 text-[#00D9FF]">
                      <Server className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold">{selected.name}</h3>
                      <p className="font-mono text-xs text-[#00D9FF]">
                        {selected.ip_address} • {selected.device_type}
                      </p>
                    </div>
                  </div>
                  <span className={`badge ${statusColorClass(selected.status)}`}>
                    {selected.status}
                  </span>
                </div>

                <div className="mt-6 flex items-center justify-around">
                  <CircularGauge label="CPU" value={selected.last_cpu_percent} color="#3185FF" />
                  <CircularGauge label="Memory" value={selected.last_memory_percent} color="#00D9FF" />
                  <CircularGauge
                    label="Loss"
                    value={selected.last_packet_loss}
                    color={selected.last_packet_loss && selected.last_packet_loss > 2 ? "#FFB547" : "#21D68B"}
                  />
                </div>

                <div className="mt-6 space-y-2 border-t border-[#1E2E45] pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#8B9BB4]">Response Time</span>
                    <span className="font-mono font-semibold text-[#21D68B]">
                      {selected.last_latency_ms !== null ? `${selected.last_latency_ms} ms` : "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8B9BB4]">Location</span>
                    <span>{selected.location}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8B9BB4]">Vendor / OS</span>
                    <span>{selected.vendor || "Unknown"} • {selected.os_info || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8B9BB4]">Last Check</span>
                    <span className="font-mono text-[11px]">{formatDateTime(selected.last_seen)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8B9BB4]">Telemetry Mode</span>
                    <span className="font-mono text-[#FFB547]">
                      {selected.is_simulated ? "SIMULATED" : monitoringStatus?.mode?.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>

              <Link to={`/devices/${selected.id}`} className="btn-secondary mt-5 w-full text-xs">
                Open Full Device Profile →
              </Link>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-[#8B9BB4]">No infrastructure devices found.</div>
          )}
        </div>
      </div>

      {/* Infrastructure Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {infra.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelectedId(d.id)}
            className={`card p-4 text-left transition ${
              selected?.id === d.id ? "border-[#00D9FF] glow-border" : "hover:border-[#3185FF]/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{d.name}</span>
              <span className={`badge ${statusColorClass(d.status)}`}>{d.status}</span>
            </div>
            <div className="mt-1 font-mono text-xs text-[#8B9BB4]">{d.ip_address}</div>
            <div className="mt-2.5 flex justify-between font-mono text-[11px]">
              <span className="text-[#00D9FF]">{d.last_latency_ms ?? "N/A"} ms</span>
              <span className="text-[#8B9BB4]">CPU: {d.last_cpu_percent !== null ? `${d.last_cpu_percent}%` : "N/A"}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
