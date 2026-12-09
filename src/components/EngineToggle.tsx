"use client";

import { Cpu, Zap } from "lucide-react";

export type Engine = "whisper" | "browser";

interface EngineToggleProps {
  value: Engine;
  onChange: (engine: Engine) => void;
  disabled?: boolean;
}

const OPTIONS: {
  id: Engine;
  label: string;
  sublabel: string;
  icon: React.ElementType;
}[] = [
  {
    id: "whisper",
    label: "Whisper AI",
    sublabel: "Open-source · Hinglish",
    icon: Cpu,
  },
  {
    id: "browser",
    label: "Browser Speech",
    sublabel: "Instant · No server",
    icon: Zap,
  },
];

export function EngineToggle({ value, onChange, disabled }: EngineToggleProps) {
  return (
    <div
      className="inline-flex items-stretch bg-neutral-100 dark:bg-neutral-900 rounded-xl p-1 gap-1"
      role="radiogroup"
      aria-label="Transcription engine"
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.id;
        const Icon = opt.icon;
        return (
          <button
            key={opt.id}
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed ${
              active
                ? "bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100"
                : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"
            }`}
          >
            <span
              className={`flex items-center justify-center w-6 h-6 rounded-md transition-colors ${
                active
                  ? "bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400"
                  : "text-neutral-400"
              }`}
            >
              <Icon size={13} strokeWidth={2} />
            </span>
            <span className="hidden sm:block">
              <span className="block text-xs font-medium leading-none mb-0.5">
                {opt.label}
              </span>
              <span className="block text-[10px] text-neutral-400 leading-none">
                {opt.sublabel}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
