import { useEffect } from "react";
import { io, Socket } from "socket.io-client";
import { SOCKET_URL } from "../services/api";

export function useMonitoringSocket(onUpdate: (payload: Record<string, unknown>) => void) {
  useEffect(() => {
    let socket: Socket | null = null;
    try {
      socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
        reconnectionAttempts: 5,
        reconnectionDelay: 3000,
      });
      socket.on("monitoring_update", (data: Record<string, unknown>) => {
        onUpdate(data);
      });
    } catch {
      // Fallback gracefully to REST polling if socket unavailable
    }
    return () => {
      if (socket) socket.disconnect();
    };
  }, [onUpdate]);
}
