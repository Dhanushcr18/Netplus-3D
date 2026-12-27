import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import DashboardLayout from "./layouts/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import OverviewPage from "./pages/OverviewPage";
import Network3DPage from "./pages/Network3DPage";
import DevicesPage from "./pages/DevicesPage";
import DeviceDetailsPage from "./pages/DeviceDetailsPage";
import TopologyPage from "./pages/TopologyPage";
import TrafficAnalyticsPage from "./pages/TrafficAnalyticsPage";
import IPManagementPage from "./pages/IPManagementPage";
import RoutersServersPage from "./pages/RoutersServersPage";
import RoutingLabPage from "./pages/RoutingLabPage";
import TcpUdpLabPage from "./pages/TcpUdpLabPage";
import CongestionWirelessPage from "./pages/CongestionWirelessPage";
import AlertsPage from "./pages/AlertsPage";
import ReportsPage from "./pages/ReportsPage";
import SettingsPage from "./pages/SettingsPage";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#080D18] text-sm text-[#8B9BB4]">
        Initializing NETPULSE 3D...
      </div>
    );
  }
  return token ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="3d-network" element={<Network3DPage />} />
              <Route path="devices" element={<DevicesPage />} />
              <Route path="devices/:id" element={<DeviceDetailsPage />} />
              <Route path="topology" element={<TopologyPage />} />
              <Route path="traffic" element={<TrafficAnalyticsPage />} />
              <Route path="ip-management" element={<IPManagementPage />} />
              <Route path="routers-servers" element={<RoutersServersPage />} />
              <Route path="routing-lab" element={<RoutingLabPage />} />
              <Route path="tcp-udp-lab" element={<TcpUdpLabPage />} />
              <Route path="congestion" element={<CongestionWirelessPage />} />
              <Route path="alerts" element={<AlertsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
