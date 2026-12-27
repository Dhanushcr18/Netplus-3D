import React, { useEffect, useState } from "react";
import { AlertTriangle, Calculator, Plus, Trash2 } from "lucide-react";
import api from "../services/api";
import type { IPAddressEntry, SubnetSummary } from "../types";

export default function IPManagementPage() {
  const [entries, setEntries] = useState<IPAddressEntry[]>([]);
  const [subnets, setSubnets] = useState<SubnetSummary[]>([]);
  const [duplicates, setDuplicates] = useState<string[]>([]);

  // New IP form
  const [ipAddr, setIpAddr] = useState("");
  const [cidr, setCidr] = useState("24");
  const [gateway, setGateway] = useState("192.168.1.1");
  const [dns, setDns] = useState("192.168.1.10, 8.8.8.8");
  const [vlan, setVlan] = useState("VLAN 20");
  const [status, setStatus] = useState("assigned");
  const [msg, setMsg] = useState("");

  // Subnet Calculator
  const [calcIp, setCalcIp] = useState("192.168.1.10");
  const [calcCidr, setCalcCidr] = useState("24");
  const [calcResult, setCalcResult] = useState<any>(null);

  const loadData = async () => {
    const res = await api.get("/ip-management");
    setEntries(res.data.ip_addresses || []);
    setSubnets(res.data.subnets || []);
    setDuplicates(res.data.duplicates || []);
  };

  useEffect(() => {
    loadData();
    handleCalc();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    try {
      const res = await api.post("/ip-management", {
        ip_address: ipAddr,
        cidr_prefix: Number(cidr),
        gateway,
        dns_server: dns,
        vlan,
        allocation_status: status,
      });
      setMsg(res.data.message);
      setIpAddr("");
      loadData();
    } catch (err: any) {
      setMsg(err?.response?.data?.error || "Failed to add IP entry.");
    }
  };

  const handleDelete = async (id: number) => {
    await api.delete(`/ip-management/${id}`);
    loadData();
  };

  const handleCalc = async (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      const res = await api.post("/ip-management/subnet-calc", {
        ip_address: calcIp,
        cidr_prefix: Number(calcCidr),
      });
      setCalcResult(res.data);
    } catch {
      setCalcResult({ error: "Invalid IP or CIDR prefix." });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">IP Address Management &amp; Subnetting</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Track IPv4 allocations, detect duplicate assignments, and calculate CIDR subnets using Python&apos;s <span className="font-mono">ipaddress</span> module.
        </p>
      </div>

      {duplicates.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Duplicate IP assignments detected in inventory: <span className="font-mono font-semibold">{duplicates.join(", ")}</span></span>
        </div>
      )}

      {/* Subnet Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {subnets.map((sub) => (
          <div key={sub.cidr} className="card p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-cyan-400">{sub.cidr}</span>
              <span className="badge bg-sky-500/15 text-sky-400">{sub.utilization_percent}% used</span>
            </div>
            <div className="mt-2 space-y-1 text-xs text-slate-400">
              <div>Network: <span className="font-mono text-slate-200">{sub.network_address}</span></div>
              <div>Broadcast: <span className="font-mono text-slate-200">{sub.broadcast_address}</span></div>
              <div>Mask: <span className="font-mono text-slate-200">{sub.subnet_mask}</span></div>
              <div>Allocated: <span className="font-semibold text-slate-200">{sub.allocated_count} / {sub.usable_hosts}</span> usable hosts</div>
            </div>
          </div>
        ))}
      </div>

      {/* Subnet Calculator */}
      <div className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Calculator className="h-4 w-4 text-cyan-400" />
          CIDR Subnet Calculator
        </h2>
        <form onSubmit={handleCalc} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">IP Address</label>
            <input className="input-field font-mono w-48" value={calcIp} onChange={(e) => setCalcIp(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">CIDR Prefix (/0–/32)</label>
            <input type="number" min={0} max={32} className="input-field font-mono w-28" value={calcCidr} onChange={(e) => setCalcCidr(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary">Calculate</button>
        </form>

        {calcResult && !calcResult.error && (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-navy-850 p-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div><div className="text-slate-400">Network Address</div><div className="mt-1 font-mono font-bold text-cyan-400">{calcResult.network_address}</div></div>
            <div><div className="text-slate-400">Broadcast</div><div className="mt-1 font-mono font-bold">{calcResult.broadcast_address}</div></div>
            <div><div className="text-slate-400">Subnet Mask</div><div className="mt-1 font-mono font-bold">{calcResult.subnet_mask}</div></div>
            <div><div className="text-slate-400">Total Addresses</div><div className="mt-1 font-mono font-bold">{calcResult.total_addresses}</div></div>
            <div><div className="text-slate-400">Usable Hosts</div><div className="mt-1 font-mono font-bold text-emerald-400">{calcResult.usable_hosts}</div></div>
            <div><div className="text-slate-400">Host Range</div><div className="mt-1 font-mono text-[11px]">{calcResult.first_usable} – {calcResult.last_usable}</div></div>
          </div>
        )}
      </div>

      {/* Add IP Form */}
      <form onSubmit={handleAdd} className="card p-5">
        <h2 className="mb-3 text-sm font-semibold">Assign New IP Entry</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input required className="input-field font-mono" placeholder="192.168.1.150" value={ipAddr} onChange={(e) => setIpAddr(e.target.value)} />
          <input type="number" min={0} max={32} className="input-field font-mono" placeholder="24" value={cidr} onChange={(e) => setCidr(e.target.value)} />
          <input className="input-field font-mono" placeholder="Gateway" value={gateway} onChange={(e) => setGateway(e.target.value)} />
          <input className="input-field font-mono" placeholder="DNS" value={dns} onChange={(e) => setDns(e.target.value)} />
          <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="assigned">Assigned</option>
            <option value="reserved">Reserved</option>
            <option value="available">Available</option>
          </select>
          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" /> Add IP
          </button>
        </div>
        {msg && <p className="mt-2 text-xs text-cyan-400">{msg}</p>}
      </form>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-navy-850">
              <tr>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Subnet Mask</th>
                <th className="px-4 py-3">Gateway</th>
                <th className="px-4 py-3">DNS</th>
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">VLAN</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {entries.map((item) => (
                <tr key={item.id} className={item.is_duplicate ? "bg-rose-500/5" : ""}>
                  <td className="px-4 py-2.5 font-mono font-medium">
                    {item.ip_address}/{item.cidr_prefix}
                  </td>
                  <td className="px-4 py-2.5 font-mono">{item.subnet_mask}</td>
                  <td className="px-4 py-2.5 font-mono">{item.gateway || "—"}</td>
                  <td className="px-4 py-2.5 font-mono">{item.dns_server}</td>
                  <td className="px-4 py-2.5">{item.device_name || "Unassigned"}</td>
                  <td className="px-4 py-2.5">{item.vlan || "—"}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`badge ${
                        item.is_duplicate
                          ? "bg-rose-500/15 text-rose-400"
                          : item.allocation_status === "assigned"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-sky-500/15 text-sky-400"
                      }`}
                    >
                      {item.is_duplicate ? "CONFLICT" : item.allocation_status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => handleDelete(item.id)} className="text-slate-400 hover:text-rose-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
