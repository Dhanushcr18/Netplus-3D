import React from "react";
import CampusScene3D from "../components/CampusScene3D";
import { useNetworkStore } from "../store/useNetworkStore";

export default function Network3DPage() {
  const { stats } = useNetworkStore();

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            3D Campus Digital Twin
          </h1>
          <p className="text-xs text-[#8B9BB4]">
            Orbit, zoom, and click any device to fly the camera and inspect live telemetry.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="badge border border-[#243754] bg-[#101827] text-[#21D68B]">
            Online: {stats?.summary.online_devices ?? 0}
          </span>
          <span className="badge border border-[#243754] bg-[#101827] text-[#FFB547]">
            Warn: {stats?.summary.warning_devices ?? 0}
          </span>
          <span className="badge border border-[#243754] bg-[#101827] text-[#FF4D61]">
            Offline: {stats?.summary.offline_devices ?? 0}
          </span>
        </div>
      </div>
      <div className="flex-1">
        <CampusScene3D heightClass="h-full min-h-[480px]" />
      </div>
    </div>
  );
}
