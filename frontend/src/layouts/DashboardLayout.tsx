import React, { useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Box,
  ChevronDown,
  FileText,
  Gauge,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  RefreshCw,
  Route,
  Search,
  Server,
  Settings,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNetworkStore } from "../store/useNetworkStore";
import { useMonitoringSocket } from "../hooks/useMonitoringSocket";
import NetpulseLogo from "../components/NetpulseLogo";
import api from "../services/api";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Monitoring",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/3d-network", label: "3D Network", icon: Box },
      { to: "/traffic", label: "Traffic Analytics", icon: BarChart3 },
      { to: "/alerts", label: "Alerts", icon: AlertTriangle },
    ],
  },
  {
    label: "Infrastructure",
    items: [
      { to: "/devices", label: "Devices", icon: Server },
      { to: "/topology", label: "Topology", icon: Network },
      { to: "/routers-servers", label: "Routers & Servers", icon: Activity },
      { to: "/ip-management", label: "IP Management", icon: Globe },
    ],
  },
  {
    label: "Labs",
    items: [
      { to: "/routing-lab", label: "Routing Lab", icon: Route },
      { to: "/tcp-udp-lab", label: "TCP & UDP Lab", icon: Zap },
      { to: "/congestion", label: "Congestion & Wi-Fi", icon: Gauge },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/reports", label: "Reports", icon: FileText },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label }))
);

export default function DashboardLayout() {
  const { admin, logout } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { fetchAll, monitoringStatus, alerts } = useNetworkStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [polling, setPolling] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const activeAlertCount = alerts.filter((a) => a.status === "active").length;
  const modeLabel = monitoringStatus?.mode || "simulation";

  const currentNav =
    ALL_NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || (location.pathname.startsWith("/devices/") ? { label: "Device Details", group: "Infrastructure" } : null);

  React.useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchAll, 12000);
    return () => clearInterval(timer);
  }, [fetchAll]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setProfileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useMonitoringSocket(
    React.useCallback(() => {
      fetchAll();
    }, [fetchAll])
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate(`/devices?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const handleManualPoll = async () => {
    setPolling(true);
    try {
      await api.post("/monitoring/poll");
      await fetchAll();
    } finally {
      setPolling(false);
    }
  };

  const displayName = admin?.full_name || admin?.username || "Administrator";
  const shortRole = admin?.role
    ? admin.role.charAt(0).toUpperCase() + admin.role.slice(1)
    : "Admin";

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#0B101B] dark:text-slate-100">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800/80 dark:bg-[#0E1422] lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800/80">
          <Link to="/" className="flex items-center">
            <NetpulseLogo />
          </Link>
          <button
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                          isActive
                            ? "bg-slate-100 font-medium text-slate-900 dark:bg-slate-800/75 dark:text-white"
                            : "font-normal text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/40 dark:hover:text-slate-200"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-blue-600 dark:bg-blue-500" />
                          )}
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? "text-blue-600 dark:text-blue-400"
                                : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                            }`}
                          />
                          <span className="flex-1 truncate">{label}</span>
                          {label === "Alerts" && activeAlertCount > 0 && (
                            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500/15 px-1.5 text-[11px] font-medium tabular-nums text-rose-600 dark:text-rose-400">
                              {activeAlertCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className="shrink-0 space-y-1 border-t border-slate-200 p-3 dark:border-slate-800/80">
          <button
            onClick={handleManualPoll}
            disabled={polling}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-normal text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-100"
          >
            <RefreshCw className={`h-4 w-4 text-slate-400 dark:text-slate-500 ${polling ? "animate-spin" : ""}`} />
            <span>{polling ? "Syncing data..." : "Sync data"}</span>
          </button>
          <button
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-normal text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4 text-slate-400 dark:text-slate-500" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 dark:border-slate-800/80 dark:bg-[#0E1422] sm:px-6">
          {/* Left: Mobile trigger + Breadcrumb / Page title */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            {currentNav && (
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-slate-400 dark:text-slate-500 sm:inline">
                  {currentNav.group}
                </span>
                <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">/</span>
                <h1 className="truncate font-medium text-slate-900 dark:text-slate-100">
                  {currentNav.label}
                </h1>
              </div>
            )}
          </div>

          {/* Right: Search, Mode, Theme, Alerts, Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <form onSubmit={handleSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search devices, IPs..."
                className="h-8 w-56 rounded-md border border-slate-200 bg-slate-50 pl-8 pr-11 text-[13px] text-slate-900 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-500 dark:focus:bg-slate-900 lg:w-64"
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500 sm:inline-block">
                ⌘K
              </kbd>
            </form>

            <div
              className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 xl:flex"
              title={`Monitoring engine is running in ${modeLabel} mode`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  modeLabel === "live" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>{modeLabel === "live" ? "Live" : "Simulation"}</span>
            </div>

            <div className="hidden h-4 w-px bg-slate-200 dark:bg-slate-800 sm:block" />

            <button
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/alerts"
              className="relative flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Alerts"
              aria-label="Alerts"
            >
              <Bell className="h-4 w-4" />
              {activeAlertCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#0E1422]" />
              )}
            </Link>

            <div className="relative pl-1" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-expanded={profileOpen}
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <span className="hidden max-w-[120px] truncate text-[13px] font-medium text-slate-700 dark:text-slate-200 sm:inline">
                  {admin?.username || "admin"}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:inline" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 z-50 mt-1.5 w-52 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-[#131B2E]">
                  <div className="border-b border-slate-100 px-2.5 py-2 dark:border-slate-800">
                    <div className="truncate text-[13px] font-medium text-slate-900 dark:text-slate-100">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {shortRole}
                    </div>
                  </div>
                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-400" />
                    Settings
                  </Link>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      navigate("/login");
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
