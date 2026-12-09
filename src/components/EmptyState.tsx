"use client";

import Link from "next/link";
import { Mic, SearchX, AlertCircle, RotateCcw } from "lucide-react";

interface EmptyStateProps {
  variant: "empty" | "no-results" | "error";
  errorMessage?: string;
  onClearFilters?: () => void;
  onRetry?: () => void;
}

export function EmptyState({
  variant,
  errorMessage,
  onClearFilters,
  onRetry,
}: EmptyStateProps) {
  if (variant === "error") {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-10 text-center flex flex-col items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center">
          <AlertCircle size={20} />
        </span>
        <h3 className="text-sm font-semibold text-[var(--text)]">
          Could not load transcripts
        </h3>
        <p className="text-xs text-[var(--muted)] max-w-sm">
          {errorMessage || "An unexpected error occurred while connecting to the database."}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw size={13} />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  if (variant === "no-results") {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center flex flex-col items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-[var(--surface-subtle)] text-[var(--muted)] flex items-center justify-center">
          <SearchX size={20} />
        </span>
        <h3 className="text-sm font-semibold text-[var(--text)]">
          No matching transcripts
        </h3>
        <p className="text-xs text-[var(--muted)]">
          Try adjusting your search query or filters.
        </p>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="px-3.5 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text)] hover:opacity-80"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center flex flex-col items-center gap-3">
      <span className="w-11 h-11 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
        <Mic size={20} />
      </span>
      <h3 className="text-sm font-semibold text-[var(--text)]">
        No transcripts yet
      </h3>
      <p className="text-xs text-[var(--muted)] max-w-sm">
        Start speaking in Hindi, English, or Hinglish to create your first saved transcript.
      </p>
      <Link
        href="/"
        className="mt-1 inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-medium transition-colors"
      >
        <Mic size={13} />
        <span>Record your first transcript</span>
      </Link>
    </div>
  );
}
