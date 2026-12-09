"use client";

import { useState, useEffect } from "react";
import { X, Save, Loader2 } from "lucide-react";
import type { TranscriptItem } from "@/types/transcript";

interface TranscriptSheetProps {
  item: TranscriptItem | null;
  onClose: () => void;
  onSave: (id: string, patch: { title: string; text: string }) => Promise<unknown>;
}

export function TranscriptSheet({ item, onClose, onSave }: TranscriptSheetProps) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setText(item.text);
    }
  }, [item]);

  if (!item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    await onSave(item.id, {
      title: title.trim() || "Untitled Recording",
      text: text.trim(),
    });
    setSaving(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit transcript"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[var(--surface)] border-l border-[var(--border)] shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--text)]">
              Transcript Details
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {item.engine === "whisper" ? "Whisper AI" : "Browser Speech"} · {item.language} ·{" "}
              {Math.round(item.durationSec)}s
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 p-5 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <label
              htmlFor="sheet-title"
              className="block text-xs font-medium text-[var(--muted)]"
            >
              Title
            </label>
            <input
              id="sheet-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>

          <div className="space-y-1.5 flex-1 flex flex-col">
            <label
              htmlFor="sheet-text"
              className="block text-xs font-medium text-[var(--muted)]"
            >
              Transcript Text
            </label>
            <textarea
              id="sheet-text"
              rows={12}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-sm text-[var(--text)] transcript-typography focus:outline-none focus:ring-2 focus:ring-[var(--primary)] resize-y"
            />
          </div>

          <div className="text-xs text-[var(--muted)] space-y-1 pt-2 border-t border-[var(--border)]">
            <p>Created: {new Date(item.createdAt).toLocaleString()}</p>
            <p>Updated: {new Date(item.updatedAt).toLocaleString()}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border)] bg-[var(--surface-subtle)]/50">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !text.trim()}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-medium disabled:opacity-40"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
