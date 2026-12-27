export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatBandwidth(kbps: number): string {
  if (!kbps || kbps <= 0) return "0 kbps";
  if (kbps >= 1000) return `${(kbps / 1000).toFixed(2)} Mbps`;
  return `${kbps.toFixed(1)} kbps`;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function statusColorClass(status: string): string {
  switch (status.toLowerCase()) {
    case "online":
      return "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
    case "warning":
      return "bg-amber-500/15 text-amber-400 border border-amber-500/30";
    case "offline":
      return "bg-rose-500/15 text-rose-400 border border-rose-500/30";
    default:
      return "bg-slate-500/15 text-slate-400 border border-slate-500/30";
  }
}

export function severityColorClass(severity: string): string {
  switch (severity.toLowerCase()) {
    case "critical":
      return "bg-rose-500/15 text-rose-400 border border-rose-500/30";
    case "warning":
      return "bg-amber-500/15 text-amber-400 border border-amber-500/30";
    default:
      return "bg-sky-500/15 text-sky-400 border border-sky-500/30";
  }
}
