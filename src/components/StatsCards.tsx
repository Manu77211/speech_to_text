"use client";

import { FileText, MessageSquare, Clock, Cpu } from "lucide-react";
import { StatsSkeleton } from "./Skeletons";

interface StatsCardsProps {
  loading: boolean;
  totalCount: number;
  totalWords: number;
  totalDurationSec: number;
  topEngine: string;
}

function formatDuration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${s}s`;
}

export function StatsCards({
  loading,
  totalCount,
  totalWords,
  totalDurationSec,
  topEngine,
}: StatsCardsProps) {
  if (loading) return <StatsSkeleton />;

  const cards = [
    {
      label: "Total Transcripts",
      value: String(totalCount),
      icon: FileText,
    },
    {
      label: "Total Words",
      value: totalWords.toLocaleString(),
      icon: MessageSquare,
    },
    {
      label: "Total Duration",
      value: formatDuration(totalDurationSec),
      icon: Clock,
    },
    {
      label: "Most-Used Engine",
      value: topEngine,
      icon: Cpu,
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs text-[var(--muted)] truncate">{label}</p>
            <p className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-[var(--text)] truncate tabular-nums">
              {value}
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-center text-[var(--muted)] shrink-0">
            <Icon size={15} />
          </span>
        </div>
      ))}
    </div>
  );
}
