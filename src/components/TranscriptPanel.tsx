"use client";

import { useEffect, useRef } from "react";
import {
  Copy,
  Trash2,
  Download,
  Save,
  Loader2,
  AudioLines,
} from "lucide-react";
import type { Lang } from "@/types/transcript";

interface TranscriptPanelProps {
  title: string;
  onTitleChange: (val: string) => void;
  lang: Lang;
  finalText: string;
  interimText: string;
  wordCount: number;
  charCount: number;
  elapsed: number;
  saving: boolean;
  onCopy: () => void;
  onClear: () => void;
  onDownload: () => void;
  onSave: () => void;
}

const EXAMPLE_SENTENCES = [
  "Hi team, aaj ka sprint review 4 baje start hoga, please join on time.",
  "Mera naam Rahul hai and I am building a real-time speech app with Next.js.",
  "Kal client demo hai, so humein database aur API performance verify karni hogi.",
];

const LANG_LABEL: Record<Lang, string> = {
  "hi-en": "Hinglish",
  "hi-IN": "Hindi (हिंदी)",
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TranscriptPanel({
  title,
  onTitleChange,
  lang,
  finalText,
  interimText,
  wordCount,
  charCount,
  elapsed,
  saving,
  onCopy,
  onClear,
  onDownload,
  onSave,
}: TranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasContent = Boolean(finalText.trim() || interimText.trim());
  const canSave = Boolean(finalText.trim()) && !saving;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [finalText, interimText]);

  return (
    <section
      aria-label="Live transcript"
      className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs min-h-[460px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border)]">
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Untitled recording"
          aria-label="Recording title"
          className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
        />
        <span className="shrink-0 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--muted)]">
          {LANG_LABEL[lang]}
        </span>
      </div>

      {/* Transcript Body */}
      <div
        ref={scrollRef}
        className="flex-1 p-5 overflow-y-auto max-h-[380px] transcript-typography text-[15px]"
      >
        {hasContent ? (
          <p className="whitespace-pre-wrap break-words">
            <span className="text-[var(--text)]">{finalText}</span>
            {interimText && (
              <span className="text-[var(--muted)]">
                {finalText ? " " : ""}
                {interimText}
                <span
                  aria-hidden="true"
                  className="inline-block w-0.5 h-4 ml-1 align-middle bg-[var(--primary)] animate-pulse"
                />
              </span>
            )}
          </p>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center py-6 gap-4">
            <div className="w-11 h-11 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
              <AudioLines size={20} />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-sm font-medium text-[var(--text)]">
                Ready to transcribe your voice
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Try speaking one of these Hinglish sentences aloud:
              </p>
            </div>
            <ul className="w-full max-w-md space-y-2 text-left">
              {EXAMPLE_SENTENCES.map((sentence, idx) => (
                <li
                  key={idx}
                  className="px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] text-xs text-[var(--muted)] leading-relaxed"
                >
                  &ldquo;{sentence}&rdquo;
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[var(--border)] bg-[var(--surface-subtle)]/50 rounded-b-xl">
        <div className="flex items-center gap-3 text-xs text-[var(--muted)] tabular-nums">
          <span>{wordCount} words</span>
          <span>·</span>
          <span>{charCount} chars</span>
          <span>·</span>
          <span className="font-mono">{formatTime(elapsed)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCopy}
            disabled={!hasContent}
            title="Copy transcript"
            aria-label="Copy transcript"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <Copy size={14} />
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={!finalText.trim()}
            title="Download .txt"
            aria-label="Download transcript as text file"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <Download size={14} />
          </button>

          <button
            type="button"
            onClick={onClear}
            disabled={!hasContent}
            title="Clear transcript"
            aria-label="Clear transcript"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-red-500 disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <Trash2 size={14} />
          </button>

          <button
            type="button"
            onClick={onSave}
            disabled={!canSave}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-medium disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ml-1"
          >
            {saving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Save size={13} />
            )}
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
