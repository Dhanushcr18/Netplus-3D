import React, { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";
import type { AdminUser } from "../types";

interface AuthContextValue {
  admin: AdminUser | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(() => {
    const saved = localStorage.getItem("scnms_admin");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("scnms_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verify = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/auth/me");
        setAdmin(res.data.admin);
        localStorage.setItem("scnms_admin", JSON.stringify(res.data.admin));
      } catch {
        setToken(null);
        setAdmin(null);
        localStorage.removeItem("scnms_token");
        localStorage.removeItem("scnms_admin");
      } finally {
        setLoading(false);
      }
    };
    verify();
  }, [token]);

  const login = async (username: string, password: string) => {
    const res = await api.post("/auth/login", { username, password });
    const newToken = res.data.access_token;
    const newAdmin = res.data.admin;
    localStorage.setItem("scnms_token", newToken);
    localStorage.setItem("scnms_admin", JSON.stringify(newAdmin));
    setToken(newToken);
    setAdmin(newAdmin);
  };

  const logout = () => {
    localStorage.removeItem("scnms_token");
    localStorage.removeItem("scnms_admin");
    setToken(null);
    setAdmin(null);
  };

  return (
    <AuthContext.Provider value={{ admin, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
