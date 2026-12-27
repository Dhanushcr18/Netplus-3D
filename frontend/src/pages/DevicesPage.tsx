import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import api from "../services/api";
import type { Device } from "../types";
import { formatDateTime, statusColorClass } from "../utils/format";

const DEVICE_TYPES = ["All", "Router", "Switch", "Server", "Desktop", "Laptop", "Printer", "Access Point", "Other"];

const EMPTY_FORM = {
  name: "",
  hostname: "",
  ip_address: "",
  mac_address: "",
  device_type: "Desktop",
  location: "Engineering Block",
  department: "Computer Science",
  connection_method: "Ethernet",
  vendor: "",
  os_info: "",
  snmp_enabled: false,
  is_critical: false,
  description: "",
};

export default function DevicesPage() {
  const [searchParams] = useSearchParams();
  const [devices, setDevices] = useState<Device[]>([]);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Device | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [pingResult, setPingResult] = useState<string | null>(null);

  const loadDevices = useCallback(async () => {
    try {
      const res = await api.get("/devices", {
        params: { search, type: typeFilter, status: statusFilter },
      });
      setDevices(res.data.devices);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (d: Device) => {
    setEditing(d);
    setForm({
      name: d.name,
      hostname: d.hostname,
      ip_address: d.ip_address,
      mac_address: d.mac_address || "",
      device_type: d.device_type,
      location: d.location,
      department: d.department,
      connection_method: d.connection_method,
      vendor: d.vendor || "",
      os_info: d.os_info || "",
      snmp_enabled: d.snmp_enabled,
      is_critical: d.is_critical,
      description: d.description || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    try {
      if (editing) {
        await api.put(`/devices/${editing.id}`, form);
      } else {
        await api.post("/devices", form);
      }
      setModalOpen(false);
      loadDevices();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to save device.");
    }
  };

  const handleDelete = async (d: Device) => {
    if (!window.confirm(`Delete device "${d.name}" (${d.ip_address})?`)) return;
    await api.delete(`/devices/${d.id}`);
    loadDevices();
  };

  const handlePing = async (d: Device) => {
    setPingResult(`Pinging ${d.ip_address}...`);
    try {
      const res = await api.post(`/devices/${d.id}/ping`);
      const r = res.data;
      setPingResult(
        r.reachable
          ? `${d.name} (${r.ip_address}): Reachable • Latency ${r.latency_ms ?? "N/A"} ms • Loss ${r.packet_loss}%`
          : `${d.name} (${r.ip_address}): Unreachable (${r.error || "Timeout"})`
      );
    } catch {
      setPingResult(`Ping failed for ${d.ip_address}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Device Management</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage routers, switches, servers, access points, and campus endpoints.
          </p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Device
        </button>
      </div>

      {pingResult && (
        <div className="flex items-center justify-between rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-300">
          <span className="font-mono">{pingResult}</span>
          <button onClick={() => setPingResult(null)} className="hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input-field pl-9"
            placeholder="Search by name, IP, MAC, hostname, location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field md:w-44"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          {DEVICE_TYPES.map((t) => (
            <option key={t} value={t}>{t === "All" ? "All Types" : t}</option>
          ))}
        </select>
        <select
          className="input-field md:w-40"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Status</option>
          <option value="online">Online</option>
          <option value="warning">Warning</option>
          <option value="offline">Offline</option>
          <option value="unknown">Unknown</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-850 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">IP / MAC</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Location / Dept</th>
                <th className="px-4 py-3">Connection</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Last Seen</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {loading ? (
                <tr><td colSpan={9} className="p-8 text-center text-slate-400">Loading devices...</td></tr>
              ) : devices.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-slate-400">No matching devices found.</td></tr>
              ) : (
                devices.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-navy-850/50">
                    <td className="px-4 py-3">
                      <Link to={`/devices/${d.id}`} className="font-medium hover:text-sky-400">
                        {d.name}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-500">{d.hostname}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <div>{d.ip_address}</div>
                      <div className="text-slate-500">{d.mac_address || "N/A"}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{d.device_type}</td>
                    <td className="px-4 py-3 text-xs">
                      <div>{d.location}</div>
                      <div className="text-slate-500">{d.department}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{d.connection_method}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${statusColorClass(d.status)}`}>{d.status}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {d.last_latency_ms !== null ? `${d.last_latency_ms} ms` : "N/A"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(d.last_seen)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => handlePing(d)} title="ICMP Ping" className="rounded p-1.5 text-slate-400 hover:bg-sky-500/15 hover:text-sky-400">
                          <Activity className="h-4 w-4" />
                        </button>
                        <Link to={`/devices/${d.id}`} title="View Details" className="rounded p-1.5 text-slate-400 hover:bg-cyan-500/15 hover:text-cyan-400">
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button onClick={() => openEdit(d)} title="Edit" className="rounded p-1.5 text-slate-400 hover:bg-amber-500/15 hover:text-amber-400">
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(d)} title="Delete" className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {editing ? "Edit Network Device" : "Add Network Device"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            {formError && (
              <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                {formError}
              </div>
            )}
            <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Device Name *</label>
                <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Core Switch B" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Hostname</label>
                <input className="input-field" value={form.hostname} onChange={(e) => setForm({ ...form, hostname: e.target.value })} placeholder="sw-b.campus.local" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">IP Address *</label>
                <input required className="input-field font-mono" value={form.ip_address} onChange={(e) => setForm({ ...form, ip_address: e.target.value })} placeholder="192.168.1.50" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">MAC Address</label>
                <input className="input-field font-mono" value={form.mac_address} onChange={(e) => setForm({ ...form, mac_address: e.target.value })} placeholder="00:1A:2B:3C:4D:50" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Device Type</label>
                <select className="input-field" value={form.device_type} onChange={(e) => setForm({ ...form, device_type: e.target.value })}>
                  {DEVICE_TYPES.filter((t) => t !== "All").map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Connection Method</label>
                <select className="input-field" value={form.connection_method} onChange={(e) => setForm({ ...form, connection_method: e.target.value })}>
                  <option>Ethernet</option>
                  <option>Fiber</option>
                  <option>Wi-Fi</option>
                  <option>VPN</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Location</label>
                <input className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Department</label>
                <input className="input-field" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Vendor</label>
                <input className="input-field" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} placeholder="Cisco / Dell / Ubiquiti" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">OS / Firmware</label>
                <input className="input-field" value={form.os_info} onChange={(e) => setForm({ ...form, os_info: e.target.value })} />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={form.snmp_enabled} onChange={(e) => setForm({ ...form, snmp_enabled: e.target.checked })} />
                  Enable SNMP monitoring (read-only)
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={form.is_critical} onChange={(e) => setForm({ ...form, is_critical: e.target.checked })} />
                  Mark as critical infrastructure
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Description</label>
                <textarea className="input-field" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">{editing ? "Update Device" : "Save Device"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
