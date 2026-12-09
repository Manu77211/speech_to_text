"use client";

import { useState, useCallback } from "react";
import {
  Pencil,
  Trash2,
  Copy,
  Volume2,
  VolumeX,
  Check,
  X,
  Save,
  Clock,
  Zap,
  Cpu,
} from "lucide-react";

interface Transcript {
  id: string;
  title: string;
  text: string;
  language: string;
  engine: string;
  durationSec: number;
  createdAt: string;
}

interface TranscriptCardProps {
  transcript: Transcript;
  onDelete: (id: string) => Promise<void>;
  onUpdate: (id: string, data: { title?: string; text?: string }) => Promise<void>;
  onToast: (message: string, type: "success" | "error" | "info") => void;
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min${m > 1 ? "s" : ""} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr${h > 1 ? "s" : ""} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d > 1 ? "s" : ""} ago`;
  return new Date(iso).toLocaleDateString();
}

export function TranscriptCard({
  transcript,
  onDelete,
  onUpdate,
  onToast,
}: TranscriptCardProps) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(transcript.title);
  const [editText, setEditText] = useState(transcript.text);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onUpdate(transcript.id, { title: editTitle, text: editText });
    setSaving(false);
    setEditing(false);
    onToast("Changes saved", "success");
  };

  const handleCancelEdit = () => {
    setEditTitle(transcript.title);
    setEditText(transcript.text);
    setEditing(false);
  };

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(transcript.text);
    setCopied(true);
    onToast("Copied to clipboard", "success");
    setTimeout(() => setCopied(false), 2000);
  }, [transcript.text, onToast]);

  const handleReadAloud = useCallback(() => {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(transcript.text);
    utter.lang = transcript.language === "hi-en" ? "hi-IN" : "en-IN";
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }, [speaking, transcript.text, transcript.language]);

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete(transcript.id);
    onToast("Deleted", "success");
  };

  const EngineIcon = transcript.engine === "whisper" ? Cpu : Zap;
  const engineStyle =
    transcript.engine === "whisper"
      ? "bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800"
      : "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800";

  return (
    <article className="group bg-white dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-neutral-300 dark:hover:border-neutral-700 transition-all flex flex-col gap-4 animate-fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {editing ? (
            <input
              autoFocus
              className="w-full text-sm font-semibold bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-500 text-neutral-900 dark:text-neutral-100"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
          ) : (
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {transcript.title}
            </h3>
          )}
          <div className="flex items-center gap-2 mt-1">
            <Clock size={11} className="text-neutral-400" />
            <span className="text-xs text-neutral-400">
              {relativeTime(transcript.createdAt)}
            </span>
            {transcript.durationSec > 0 && (
              <span className="text-xs text-neutral-300 dark:text-neutral-600">
                · {transcript.durationSec}s
              </span>
            )}
          </div>
        </div>

        {/* Badges */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${engineStyle}`}
          >
            <EngineIcon size={10} strokeWidth={2} />
            {transcript.engine}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700">
            {transcript.language}
          </span>
        </div>
      </div>

      {/* Text body */}
      {editing ? (
        <textarea
          className="w-full text-sm bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500 text-neutral-900 dark:text-neutral-100 leading-relaxed"
          rows={5}
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
        />
      ) : (
        <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed line-clamp-4">
          {transcript.text}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1.5 pt-1 border-t border-neutral-100 dark:border-neutral-800">
        {editing ? (
          <>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 text-xs bg-violet-600 hover:bg-violet-700 text-white px-3 py-1.5 rounded-lg disabled:opacity-60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <Save size={12} />
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              onClick={handleCancelEdit}
              className="flex items-center gap-1.5 text-xs bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 px-3 py-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <X size={12} />
              Cancel
            </button>
          </>
        ) : (
          <>
            <ActionBtn
              onClick={() => setEditing(true)}
              title="Edit"
              icon={<Pencil size={14} />}
            />
            <ActionBtn
              onClick={handleCopy}
              title={copied ? "Copied!" : "Copy"}
              icon={
                copied ? (
                  <Check size={14} className="text-emerald-500" />
                ) : (
                  <Copy size={14} />
                )
              }
            />
            <ActionBtn
              onClick={handleReadAloud}
              title={speaking ? "Stop reading" : "Read aloud"}
              icon={
                speaking ? (
                  <VolumeX size={14} className="text-violet-600 dark:text-violet-400" />
                ) : (
                  <Volume2 size={14} />
                )
              }
              active={speaking}
            />

            <div className="flex-1" />

            {confirmDelete ? (
              <div className="flex items-center gap-2 animate-fade-in-up">
                <span className="text-xs text-neutral-500">Delete?</span>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="text-xs bg-red-600 hover:bg-red-700 text-white px-2.5 py-1.5 rounded-lg disabled:opacity-60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  {deleting ? "…" : "Yes, delete"}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 px-2.5 py-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <ActionBtn
                onClick={() => setConfirmDelete(true)}
                title="Delete"
                icon={<Trash2 size={14} />}
                danger
              />
            )}
          </>
        )}
      </div>
    </article>
  );
}

function ActionBtn({
  onClick,
  title,
  icon,
  active,
  danger,
}: {
  onClick: () => void;
  title: string;
  icon: React.ReactNode;
  active?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
        danger
          ? "text-neutral-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400"
          : active
          ? "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/30"
          : "text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-300"
      }`}
    >
      {icon}
    </button>
  );
}
