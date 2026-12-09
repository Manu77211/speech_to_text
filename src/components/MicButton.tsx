"use client";

import { Mic, Square, Loader2, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";
import type { RecorderStatus } from "@/types/transcript";

interface MicButtonProps {
  status: RecorderStatus;
  processing?: boolean;
  elapsed: number;
  onClick: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MicButton({
  status,
  processing,
  elapsed,
  onClick,
}: MicButtonProps) {
  const isListening = status === "listening" || status === "processing";
  const isConnecting = status === "connecting";
  const isError = status === "error";

  return (
    <div className="flex flex-col items-center gap-3 py-4">
      <div className="relative flex items-center justify-center">
        {isListening && (
          <>
            <motion.span
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.5 }}
              animate={{ scale: 1.45, opacity: 0 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
              className="absolute w-28 h-28 rounded-full border border-red-500/40"
            />
            <motion.span
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.4 }}
              animate={{ scale: 1.65, opacity: 0 }}
              transition={{
                duration: 1.5,
                delay: 0.4,
                repeat: Infinity,
                ease: "easeOut",
              }}
              className="absolute w-28 h-28 rounded-full border border-red-500/25"
            />
          </>
        )}

        <motion.button
          type="button"
          onClick={onClick}
          whileTap={{ scale: 0.94 }}
          transition={{ type: "spring", stiffness: 450, damping: 28 }}
          aria-label={
            isListening
              ? "Stop recording"
              : isConnecting
                ? "Connecting microphone"
                : "Start recording"
          }
          className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--primary)]/40 ${
            isListening
              ? "bg-red-600 hover:bg-red-700 border-red-500 text-white shadow-lg shadow-red-600/20"
              : isConnecting
                ? "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--primary)]"
                : isError
                  ? "bg-red-500/10 hover:bg-red-500/15 border-red-500/40 text-red-500"
                  : "bg-[var(--primary)] hover:bg-[var(--primary-hover)] border-[var(--primary)] text-white shadow-lg shadow-indigo-500/20"
          }`}
        >
          {isListening ? (
            <>
              <Square size={26} fill="currentColor" strokeWidth={1.5} />
              <span
                aria-hidden="true"
                className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-white animate-pulse"
              />
            </>
          ) : isConnecting ? (
            <Loader2 size={28} className="animate-spin" />
          ) : isError ? (
            <AlertTriangle size={28} />
          ) : (
            <Mic size={30} strokeWidth={1.9} />
          )}
        </motion.button>
      </div>

      {/* Timer & Spacebar Hint */}
      <div className="flex flex-col items-center gap-1 text-center">
        {isListening || elapsed > 0 ? (
          <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--text)]">
            {isListening && (
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            )}
            <span>{formatTime(elapsed)}</span>
            {processing && (
              <span className="text-[11px] font-sans text-[var(--primary)]">
                · Transcribing…
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-[var(--muted)]">
            Press <kbd className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] font-mono text-[10px]">Space</kbd> to start
          </span>
        )}
      </div>
    </div>
  );
}
