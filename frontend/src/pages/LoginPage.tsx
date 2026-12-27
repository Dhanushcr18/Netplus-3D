import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import NetpulseLogo from "../components/NetpulseLogo";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("Admin@123");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username, password);
      navigate("/");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Login failed. Ensure the Flask backend is running on port 5000.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080D18] p-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(49,133,255,0.2),_transparent_50%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,_rgba(0,217,255,0.14),_transparent_45%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,217,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(0,217,255,0.08) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="glass-panel relative z-10 w-full max-w-md p-8 glow-border">
        <div className="mb-7 flex flex-col items-center text-center">
          <NetpulseLogo className="mb-3 scale-125" />
          <p className="mt-2 font-display text-sm font-medium text-[#00D9FF]">
            See Your Network. Control Your Campus.
          </p>
          <p className="mt-1 text-xs text-[#8B9BB4]">
            Enterprise 3D Digital Twin &amp; Network Operations Center
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#FF4D61]/40 bg-[#FF4D61]/10 px-3.5 py-2.5 text-xs text-[#FF4D61]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#8B9BB4]">
              Username or Email
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9BB4]" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#8B9BB4]">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9BB4]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field pl-9"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? "Authenticating..." : "Launch NETPULSE 3D Console"}
          </button>
        </form>

        <div className="mt-6 rounded-lg border border-[#243754] bg-[#0D1524]/80 p-3 text-center text-xs text-[#8B9BB4]">
          Demo Credentials: <span className="font-mono text-[#00D9FF]">admin</span> /{" "}
          <span className="font-mono text-[#00D9FF]">Admin@123</span>
        </div>
      </div>
    </div>
  );
}
