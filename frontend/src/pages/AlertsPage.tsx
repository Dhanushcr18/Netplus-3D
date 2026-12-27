import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, CheckCheck } from "lucide-react";
import api from "../services/api";
import type { NetworkAlert } from "../types";
import { formatDateTime, severityColorClass } from "../utils/format";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<NetworkAlert[]>([]);
  const [counts, setCounts] = useState({ active: 0, acknowledged: 0, resolved: 0, critical: 0 });
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("all");

  const loadAlerts = useCallback(async () => {
    const res = await api.get("/alerts", { params: { severity, status } });
    setAlerts(res.data.alerts || []);
    setCounts(res.data.counts || { active: 0, acknowledged: 0, resolved: 0, critical: 0 });
  }, [severity, status]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const acknowledge = async (id: number) => {
    await api.put(`/alerts/${id}/acknowledge`);
    loadAlerts();
  };

  const resolve = async (id: number) => {
    await api.put(`/alerts/${id}/resolve`);
    loadAlerts();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Network Alerts</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Deduplicated threshold and reachability alerts with acknowledgment workflow.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="card p-4">
          <div className="text-xs text-slate-400">Active Alerts</div>
          <div className="mt-1 text-2xl font-bold text-amber-400">{counts.active}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-400">Critical Active</div>
          <div className="mt-1 text-2xl font-bold text-rose-400">{counts.critical}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-400">Acknowledged</div>
          <div className="mt-1 text-2xl font-bold text-sky-400">{counts.acknowledged}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-400">Resolved</div>
          <div className="mt-1 text-2xl font-bold text-emerald-400">{counts.resolved}</div>
        </div>
      </div>

      <div className="card flex flex-wrap gap-3 p-4">
        <select className="input-field w-44" value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Informational</option>
        </select>
        <select className="input-field w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="space-y-3">
        {alerts.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-400">
            No alerts match the selected filters.
          </div>
        ) : (
          alerts.map((a) => (
            <div key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span className="font-semibold text-sm">{a.title}</span>
                  <span className={`badge ${severityColorClass(a.severity)}`}>{a.severity}</span>
                  <span className="badge bg-slate-500/15 text-slate-400 uppercase">{a.status}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{a.description}</p>
                <div className="text-[11px] text-slate-500">
                  {a.device_name} {a.device_ip ? `(${a.device_ip})` : ""} • {formatDateTime(a.timestamp)}
                  {a.acknowledged_by ? ` • Ack by ${a.acknowledged_by}` : ""}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {a.status === "active" && (
                  <button onClick={() => acknowledge(a.id)} className="btn-secondary py-1.5 text-xs">
                    <Check className="h-3.5 w-3.5" /> Acknowledge
                  </button>
                )}
                {a.status !== "resolved" && (
                  <button onClick={() => resolve(a.id)} className="btn-primary py-1.5 text-xs">
                    <CheckCheck className="h-3.5 w-3.5" /> Resolve
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
