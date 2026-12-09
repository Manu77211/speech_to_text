"use client";

import { Volume2, VolumeX, Copy, Download, Pencil, Trash2 } from "lucide-react";
import type { TranscriptItem } from "@/types/transcript";
import { formatRelativeTime, highlightText } from "@/lib/highlight";

interface TranscriptTableProps {
  items: TranscriptItem[];
  searchQuery: string;
  selectedIds: string[];
  speakingId: string | null;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onOpenSheet: (item: TranscriptItem) => void;
  onCopy: (item: TranscriptItem) => void;
  onToggleSpeak: (item: TranscriptItem) => void;
  onDownload: (item: TranscriptItem) => void;
  onDelete: (item: TranscriptItem) => void;
}

export function TranscriptTable({
  items,
  searchQuery,
  selectedIds,
  speakingId,
  onToggleSelect,
  onToggleSelectAll,
  onOpenSheet,
  onCopy,
  onToggleSpeak,
  onDownload,
  onDelete,
}: TranscriptTableProps) {
  const allSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/60 text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider">
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label="Select all transcripts"
                  className="rounded border-[var(--border)] accent-[var(--primary)]"
                />
              </th>
              <th className="px-3 py-3">Title &amp; Preview</th>
              <th className="px-3 py-3 hidden md:table-cell">Engine</th>
              <th className="px-3 py-3 hidden sm:table-cell">Language</th>
              <th className="px-3 py-3 hidden lg:table-cell">Duration</th>
              <th className="px-3 py-3 hidden sm:table-cell">Created</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)] text-xs">
            {items.map((item) => {
              const selected = selectedIds.includes(item.id);
              const isSpeaking = speakingId === item.id;

              return (
                <tr
                  key={item.id}
                  onClick={() => onOpenSheet(item)}
                  className={`cursor-pointer transition-colors hover:bg-[var(--surface-subtle)]/50 ${
                    selected ? "bg-[var(--primary-soft)]/40" : ""
                  }`}
                >
                  <td
                    className="px-4 py-3.5 align-top"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelect(item.id)}
                      aria-label={`Select ${item.title}`}
                      className="mt-0.5 rounded border-[var(--border)] accent-[var(--primary)]"
                    />
                  </td>

                  <td className="px-3 py-3.5 max-w-md">
                    <div className="font-medium text-sm text-[var(--text)] truncate">
                      {highlightText(item.title, searchQuery)}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--muted)] line-clamp-2 transcript-typography">
                      {highlightText(item.text, searchQuery)}
                    </p>
                  </td>

                  <td className="px-3 py-3.5 hidden md:table-cell whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--text)]">
                      {item.engine === "whisper" ? "Whisper AI" : "Browser"}
                    </span>
                  </td>

                  <td className="px-3 py-3.5 hidden sm:table-cell whitespace-nowrap text-[var(--muted)]">
                    {item.language}
                  </td>

                  <td className="px-3 py-3.5 hidden lg:table-cell whitespace-nowrap font-mono text-[var(--muted)] tabular-nums">
                    {Math.round(item.durationSec)}s
                  </td>

                  <td
                    className="px-3 py-3.5 hidden sm:table-cell whitespace-nowrap text-[var(--muted)]"
                    title={new Date(item.createdAt).toLocaleString()}
                  >
                    {formatRelativeTime(item.createdAt)}
                  </td>

                  <td
                    className="px-4 py-3.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleSpeak(item)}
                        aria-label={isSpeaking ? "Stop reading aloud" : "Read aloud"}
                        title={isSpeaking ? "Stop" : "Read Aloud (TTS)"}
                        className={`p-1.5 rounded-md transition-colors ${
                          isSpeaking
                            ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                            : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                        }`}
                      >
                        {isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopy(item)}
                        aria-label="Copy transcript"
                        title="Copy"
                        className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownload(item)}
                        aria-label="Download transcript"
                        title="Download .txt"
                        className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSheet(item)}
                        aria-label="Edit transcript"
                        title="Edit"
                        className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label="Delete transcript"
                        title="Delete"
                        className="p-1.5 rounded-md text-[var(--muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
