import React from "react";

interface Props {
  compact?: boolean;
  className?: string;
}

export default function NetpulseLogo({ compact = false, className = "" }: Props) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
          <path
            d="M3 12h3.5l2.2-5.5L12.5 18l2.6-8 1.9 2H21"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            NetPulse
          </div>
          <div className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
            Campus Network
          </div>
        </div>
      )}
    </div>
  );
}
