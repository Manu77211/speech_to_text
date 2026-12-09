"use client";

import { AlertCircle, CheckCircle2, Loader2, Radio } from "lucide-react";
import type { RecorderStatus } from "@/types/transcript";

interface StatusPillProps {
  status: RecorderStatus;
  processing?: boolean;
  errorMsg?: string;
}

export function StatusPill({ status, processing, errorMsg }: StatusPillProps) {
  if (status === "error" && errorMsg) {
    return (
      <div
        role="alert"
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs font-medium text-red-600 dark:text-red-400"
      >
        <AlertCircle size={13} className="shrink-0" />
        <span>{errorMsg}</span>
      </div>
    );
  }

  if (processing) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--primary-soft)] border border-[var(--primary)]/30 text-xs font-medium text-[var(--primary)]">
        <Loader2 size={12} className="animate-spin" />
        <span>Transcribing...</span>
      </div>
    );
  }

  if (status === "listening") {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <Radio size={12} className="animate-pulse" />
        <span>Listening...</span>
      </div>
    );
  }

  if (status === "connecting") {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-xs font-medium text-amber-600 dark:text-amber-400">
        <Loader2 size={12} className="animate-spin" />
        <span>Connecting...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] text-xs font-medium text-[var(--muted)]">
      <CheckCircle2 size={12} />
      <span>Ready</span>
    </div>
  );
}
