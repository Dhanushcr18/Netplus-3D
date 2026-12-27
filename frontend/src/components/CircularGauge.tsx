import React from "react";

interface Props {
  label: string;
  value: number | null;
  color?: string;
  unit?: string;
}

export default function CircularGauge({
  label,
  value,
  color = "#00D9FF",
  unit = "%",
}: Props) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const pct = value !== null && value !== undefined ? Math.max(0, Math.min(100, value)) : 0;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r={radius} stroke="#1E2E45" strokeWidth="5" fill="none" />
          <circle
            cx="32"
            cy="32"
            r={radius}
            stroke={value !== null ? color : "#475569"}
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={value !== null ? dashOffset : circumference}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <span className="absolute font-mono text-[11px] font-semibold text-[#F4F7FC]">
          {value !== null ? `${Math.round(value)}${unit}` : "N/A"}
        </span>
      </div>
      <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#8B9BB4]">
        {label}
      </span>
    </div>
  );
}
