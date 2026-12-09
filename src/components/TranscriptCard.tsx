"use client";

import { Volume2, VolumeX, Copy, Download, Pencil, Trash2 } from "lucide-react";
import type { TranscriptItem } from "@/types/transcript";
import { formatRelativeTime, highlightText } from "@/lib/highlight";

interface TranscriptCardProps {
  item: TranscriptItem;
  searchQuery: string;
  selected: boolean;
  isSpeaking: boolean;
  onToggleSelect: () => void;
  onOpenSheet: () => void;
  onCopy: () => void;
  onToggleSpeak: () => void;
  onDownload: () => void;
  onDelete: () => void;
}

export function TranscriptCard({
  item,
  searchQuery,
  selected,
  isSpeaking,
  onToggleSelect,
  onOpenSheet,
  onCopy,
  onToggleSpeak,
  onDownload,
  onDelete,
}: TranscriptCardProps) {
  return (
    <article
      onClick={onOpenSheet}
      className={`cursor-pointer rounded-xl border bg-[var(--surface)] p-5 transition-all hover:border-[var(--primary)]/40 flex flex-col justify-between gap-4 ${
        selected ? "border-[var(--primary)] ring-1 ring-[var(--primary)]/30" : "border-[var(--border)]"
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <input
              type="checkbox"
              checked={selected}
              onClick={(e) => e.stopPropagation()}
              onChange={onToggleSelect}
              aria-label={`Select ${item.title}`}
              className="mt-1 rounded border-[var(--border)] accent-[var(--primary)] shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[var(--text)] truncate">
                {highlightText(item.title, searchQuery)}
              </h3>
              <p
                className="text-[11px] text-[var(--muted)]"
                title={new Date(item.createdAt).toLocaleString()}
              >
                {formatRelativeTime(item.createdAt)} · {Math.round(item.durationSec)}s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--text)]">
              {item.engine === "whisper" ? "Whisper" : "Browser"}
            </span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--muted)]">
              {item.language}
            </span>
          </div>
        </div>

        <p className="text-sm text-[var(--muted)] line-clamp-3 transcript-typography">
          {highlightText(item.text, searchQuery)}
        </p>
      </div>

      <div
        className="flex items-center justify-end gap-1 pt-3 border-t border-[var(--border)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onToggleSpeak}
          aria-label={isSpeaking ? "Stop reading aloud" : "Read aloud"}
          title="Read Aloud (TTS)"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
            isSpeaking
              ? "bg-[var(--primary-soft)] text-[var(--primary)]"
              : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          }`}
        >
          {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
          <span>{isSpeaking ? "Stop" : "Listen"}</span>
        </button>
        <button
          type="button"
          onClick={onCopy}
          aria-label="Copy transcript"
          title="Copy"
          className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
        >
          <Copy size={14} />
        </button>
        <button
          type="button"
          onClick={onDownload}
          aria-label="Download transcript"
          title="Download .txt"
          className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
        >
          <Download size={14} />
        </button>
        <button
          type="button"
          onClick={onOpenSheet}
          aria-label="Edit transcript"
          title="Edit"
          className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete transcript"
          title="Delete"
          className="p-1.5 rounded-md text-[var(--muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </article>
  );
}
