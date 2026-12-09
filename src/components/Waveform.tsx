"use client";

interface WaveformProps {
  level: number; // 0 - 100
  active: boolean;
}

const WEIGHTS = [0.35, 0.65, 0.9, 0.55, 1.0, 0.75, 0.45, 0.85, 0.6, 0.95, 0.5, 0.7, 0.4, 0.8, 0.55, 0.35];

export function Waveform({ level, active }: WaveformProps) {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center gap-1 h-10 px-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]"
    >
      {WEIGHTS.map((w, idx) => {
        const heightPct = active
          ? Math.max(18, Math.min(100, level * w * 1.15 + 14))
          : 16;
        return (
          <span
            key={idx}
            style={{ height: `${heightPct}%` }}
            className={`w-1 rounded-full transition-all duration-100 ${
              active ? "bg-[var(--primary)]" : "bg-[var(--muted)]/30"
            }`}
          />
        );
      })}
    </div>
  );
}
