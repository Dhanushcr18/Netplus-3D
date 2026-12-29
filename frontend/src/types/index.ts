export interface AdminUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: string;
  created_at?: string;
  last_login_at?: string;
}

export type DeviceStatus = "online" | "offline" | "warning" | "unknown";

export interface Device {
  id: number;
  name: string;
  hostname: string;
  ip_address: string;
  mac_address: string | null;
  device_type: string;
  location: string;
  department: string;
  connection_method: string;
  status: DeviceStatus;
  snmp_enabled: boolean;
  snmp_host: string | null;
  snmp_port: number;
  is_critical: boolean;
  is_simulated: boolean;
  description: string | null;
  vendor: string | null;
  os_info: string | null;
  last_latency_ms: number | null;
  last_packet_loss: number | null;
  last_cpu_percent: number | null;
  last_memory_percent: number | null;
  consecutive_failures: number;
  last_seen: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TrafficPoint {
  id: number;
  device_id: number | null;
  device_name: string;
  interface_name: string;
  upload_kbps: number;
  download_kbps: number;
  bytes_sent: number;
  bytes_recv: number;
  packets_sent: number;
  packets_recv: number;
  utilization_percent: number;
  data_source: string;
  timestamp: string;
}

export interface NetworkAlert {
  id: number;
  device_id: number | null;
  device_name: string;
  device_ip: string | null;
  alert_key: string;
  title: string;
  severity: "critical" | "warning" | "info";
  category: string;
  description: string;
  status: "active" | "acknowledged" | "resolved";
  acknowledged: boolean;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
  resolved_at: string | null;
  is_simulated: boolean;
  timestamp: string;
}

export interface MonitoringStatus {
  running: boolean;
  mode: "simulation" | "live";
  polling_interval_seconds: number;
  status: string;
  last_run_at: string | null;
  cycles_completed: number;
  last_error: string | null;
  local_psutil?: {
    upload_kbps: number;
    download_kbps: number;
    bytes_sent: number;
    bytes_recv: number;
    packets_sent: number;
    packets_recv: number;
    source: string;
  };
  capabilities?: {
    psutil: boolean;
    icmp_ping: boolean;
    snmp_installed: boolean;
    scapy_installed: boolean;
  };
}

export interface DashboardStats {
  monitoring_mode: "simulation" | "live";
  data_source: string;
  last_update: string | null;
  summary: {
    total_devices: number;
    active_devices: number;
    online_devices: number;
    warning_devices: number;
    offline_devices: number;
    unknown_devices: number;
    total_bandwidth_kbps: number;
    upload_kbps: number;
    download_kbps: number;
    avg_latency_ms: number;
    availability_percent: number;
    health_score: number;
    active_alerts: number;
  };
  status_distribution: Array<{ name: string; value: number; color: string }>;
  traffic_series: TrafficPoint[];
  daily_usage: Array<{ day: string; upload_kbps: number; download_kbps: number }>;
  latency_history: Array<{ timestamp: string; avg_latency_ms: number; avg_packet_loss?: number }>;
  top_consumers: Array<{
    device_id: number;
    name: string;
    ip_address: string;
    device_type: string;
    upload_kbps: number;
    download_kbps: number;
    total_kbps: number;
    data_source: string;
  }>;
  recent_devices: Device[];
  recent_alerts: NetworkAlert[];
}

export interface IPAddressEntry {
  id: number;
  ip_address: string;
  cidr_prefix: number;
  subnet_mask: string;
  gateway: string | null;
  dns_server: string;
  vlan: string | null;
  allocation_status: string;
  is_duplicate: boolean;
  notes: string | null;
  device_id: number | null;
  device_name: string | null;
  network_address?: string;
  broadcast_address?: string;
  cidr?: string;
}

export interface SubnetSummary {
  cidr: string;
  network_address: string;
  broadcast_address: string;
  subnet_mask: string;
  total_addresses: number;
  usable_hosts: number;
  allocated_count: number;
  utilization_percent: number;
}
