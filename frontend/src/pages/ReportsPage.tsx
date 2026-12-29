import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import api from "../services/api";
import { statusColorClass } from "../utils/format";

export default function ReportsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(weekAgo);
  const [endDate, setEndDate] = useState(today);
  const [report, setReport] = useState<any>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const loadReport = async () => {
    const res = await api.get("/reports", { params: { start: startDate, end: endDate } });
    setReport(res.data);
  };

  useEffect(() => {
    loadReport();
  }, []);

  const exportFile = async (format: "pdf" | "csv") => {
    setDownloading(format);
    try {
      const res = await api.get("/reports", {
        params: { start: startDate, end: endDate, format },
        responseType: "blob",
      });
      const blob = new Blob([res.data], {
        type: format === "pdf" ? "application/pdf" : "text/csv",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `campus-network-report-${startDate}-to-${endDate}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Performance Reports</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate executive campus network availability, traffic, and alert reports.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => exportFile("csv")} disabled={downloading !== null} className="btn-secondary">
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            {downloading === "csv" ? "Exporting..." : "Export CSV"}
          </button>
          <button onClick={() => exportFile("pdf")} disabled={downloading !== null} className="btn-primary">
            <FileText className="h-4 w-4" />
            {downloading === "pdf" ? "Generating..." : "Export PDF"}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-end gap-4 p-4">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Start Date</label>
          <input type="date" className="input-field" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">End Date</label>
          <input type="date" className="input-field" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <button onClick={loadReport} className="btn-secondary">
          <Download className="h-4 w-4" /> Refresh Preview
        </button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="card p-4">
              <div className="text-xs text-slate-400">Availability</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">{report.summary.availability_percent}%</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-400">Avg Latency</div>
              <div className="mt-1 text-2xl font-bold text-cyan-400">{report.summary.avg_latency_ms} ms</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-400">Avg Download</div>
              <div className="mt-1 text-2xl font-bold">{report.summary.avg_download_kbps} kbps</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-400">Alerts in Period</div>
              <div className="mt-1 text-2xl font-bold text-amber-400">{report.summary.total_alerts}</div>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold">Device Availability Snapshot ({report.monitoring_mode.toUpperCase()})</h2>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {report.monitoring_mode.toLowerCase() === "simulation"
                  ? "Simulation mode: normal baseline jitter is 0–0.9%, Computer Lab PC 2 simulates degraded latency/loss (1.5–6.2%), and non-critical devices have a 3% timeout chance."
                  : "Live mode: packet loss and reasons are derived from real ICMP ping probes."}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-navy-850">
                  <tr>
                    <th className="px-4 py-2.5">Device</th>
                    <th className="px-4 py-2.5">IP Address</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Latency</th>
                    <th className="px-4 py-2.5">Packet Loss</th>
                    <th className="px-4 py-2.5">Reason for Packet Loss</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {report.devices.map((d: any) => {
                    const lossVal = d.last_packet_loss ?? 0;
                    const reasonText = d.packet_loss_reason || "No data";
                    const reasonClass =
                      d.status === "offline" || lossVal >= 100
                        ? "text-rose-400"
                        : d.status === "warning" || lossVal >= 1.5
                        ? "text-amber-400"
                        : "text-slate-400";
                    return (
                      <tr key={d.id}>
                        <td className="px-4 py-2.5 font-medium">{d.name}</td>
                        <td className="px-4 py-2.5 font-mono">{d.ip_address}</td>
                        <td className="px-4 py-2.5">{d.device_type}</td>
                        <td className="px-4 py-2.5">
                          <span className={`badge ${statusColorClass(d.status)}`}>{d.status}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono">{d.last_latency_ms ?? "N/A"} ms</td>
                        <td className="px-4 py-2.5 font-mono">{d.last_packet_loss ?? "N/A"}%</td>
                        <td className={`px-4 py-2.5 ${reasonClass}`}>{reasonText}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
