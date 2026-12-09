"use client";

import { Cpu, Zap } from "lucide-react";
import type { BackendHealth, Engine } from "@/types/transcript";

interface EngineSelectorProps {
  value: Engine;
  onChange: (engine: Engine) => void;
  health: BackendHealth;
  disabled?: boolean;
}

const HEALTH_DOT: Record<BackendHealth, { color: string; title: string }> = {
  checking: { color: "bg-zinc-400 animate-pulse", title: "Checking Whisper backend..." },
  healthy: { color: "bg-emerald-500", title: "Whisper backend ready" },
  slow: { color: "bg-amber-500", title: "Whisper backend slow" },
  down: { color: "bg-red-500", title: "Whisper key not configured (use Browser Speech)" },
};

export function EngineSelector({
  value,
  onChange,
  health,
  disabled,
}: EngineSelectorProps) {
  const dot = HEALTH_DOT[health];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">
          Engine
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted)]"
          title={dot.title}
        >
          <span className={`w-2 h-2 rounded-full ${dot.color}`} />
          <span>Whisper {health === "healthy" ? "Ready" : health === "slow" ? "Slow" : health === "checking" ? "Checking" : "Offline"}</span>
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Transcription engine"
        className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]"
      >
        <button
          type="button"
          role="radio"
          aria-checked={value === "whisper"}
          disabled={disabled}
          onClick={() => onChange("whisper")}
          className={`flex items-start gap-2.5 p-2.5 rounded-lg text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-50 ${
            value === "whisper"
              ? "bg-[var(--surface)] border border-[var(--border)] shadow-xs text-[var(--text)]"
              : "border border-transparent text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          <span
            className={`mt-0.5 flex items-center justify-center w-6 h-6 rounded-md shrink-0 ${
              value === "whisper"
                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                : "text-[var(--muted)]"
            }`}
          >
            <Cpu size={14} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-medium">
              Whisper AI
              <span className={`w-1.5 h-1.5 rounded-full ${dot.color}`} />
            </span>
            <span className="block text-[11px] text-[var(--muted)] truncate">
              Open-source, Hinglish
            </span>
          </span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={value === "browser"}
          disabled={disabled}
          onClick={() => onChange("browser")}
          className={`flex items-start gap-2.5 p-2.5 rounded-lg text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-50 ${
            value === "browser"
              ? "bg-[var(--surface)] border border-[var(--border)] shadow-xs text-[var(--text)]"
              : "border border-transparent text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          <span
            className={`mt-0.5 flex items-center justify-center w-6 h-6 rounded-md shrink-0 ${
              value === "browser"
                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                : "text-[var(--muted)]"
            }`}
          >
            <Zap size={14} />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-medium">Browser Speech</span>
            <span className="block text-[11px] text-[var(--muted)] truncate">
              Instant, no server
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
