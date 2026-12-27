import React, { useEffect, useState } from "react";

interface Props {
  value: number;
  decimals?: number;
  suffix?: string;
  durationMs?: number;
}

export default function AnimatedNumber({
  value,
  decimals = 0,
  suffix = "",
  durationMs = 600,
}: Props) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = display;
    const delta = value - from;
    if (Math.abs(delta) < 0.01) {
      setDisplay(value);
      return;
    }
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + delta * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return (
    <span className="font-mono tabular-nums">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
