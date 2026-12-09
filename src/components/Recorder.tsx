"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
} from "react";
import { useRouter } from "next/navigation";
import {
  Mic,
  Square,
  Copy,
  Check,
  Save,
  Trash2,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { EngineToggle, type Engine } from "./EngineToggle";
import { useToast } from "./Toast";
import { Toast } from "./Toast";
import { AudioChunkRecorder } from "@/lib/audio";
import { WhisperSession } from "@/lib/whisperClient";

type Lang = "hi-IN" | "en-IN";
type Status =
  | "idle"
  | "requesting"
  | "listening"
  | "waking"
  | "connecting"
  | "error";

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "hi-IN", label: "Hinglish (Auto)" },
  { value: "en-IN", label: "English (en-IN)" },
];

export function Recorder() {
  const router = useRouter();
  const { toasts, addToast, dismiss } = useToast();

  const [engine, setEngine] = useState<Engine>("browser");
  const [lang, setLang] = useState<Lang>("hi-IN");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [finalText, setFinalText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [processing, setProcessing] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isListeningRef = useRef(false);
  const audioRecorderRef = useRef<AudioChunkRecorder | null>(null);
  const whisperSessionRef = useRef<WhisperSession | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  const isListening = status === "listening";
  const fullText = finalText + (interimText ? " " + interimText : "");
  const wordCount = finalText.trim() ? finalText.trim().split(/\s+/).length : 0;

  // Audio level visualizer
  const startAudioLevel = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const tick = () => {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setAudioLevel(Math.min(100, avg * 2));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // non-fatal — visualizer just won't show
    }
  }, []);

  const stopAudioLevel = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    setAudioLevel(0);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    setElapsed(0);
    startTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const startBrowserSpeech = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SR) {
      setStatus("error");
      setErrorMsg(
        "Web Speech API is not supported in this browser. Try Chrome or Edge."
      );
      return;
    }

    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    recognitionRef.current = rec;

    rec.onstart = () => {
      isListeningRef.current = true;
      setStatus("listening");
      setErrorMsg("");
      startTimer();
      startAudioLevel();
    };

    rec.onresult = (e: SpeechRecognitionEvent) => {
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t + " ";
        else interim += t;
      }
      if (final) setFinalText((prev) => prev + final);
      setInterimText(interim);
    };

    rec.onerror = (e: SpeechRecognitionErrorEvent) => {
      if (e.error === "not-allowed" || e.error === "permission-denied") {
        setStatus("error");
        setErrorMsg(
          "Microphone access denied. Allow mic permission in your browser settings."
        );
      } else if (e.error === "no-speech") {
        // non-fatal, keep going
      } else {
        setStatus("error");
        setErrorMsg(`Speech recognition error: ${e.error}`);
      }
    };

    rec.onend = () => {
      if (isListeningRef.current) {
        // auto-restart on unexpected end
        try { rec.start(); } catch { /* already stopped */ }
      }
    };

    setStatus("requesting");
    try {
      rec.start();
    } catch {
      setStatus("error");
      setErrorMsg("Could not start microphone. Is another app using it?");
    }
  }, [lang, startTimer, startAudioLevel]);

  const stopRecording = useCallback(() => {
    isListeningRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    audioRecorderRef.current?.stop();
    audioRecorderRef.current = null;
    whisperSessionRef.current?.close();
    whisperSessionRef.current = null;
    setInterimText("");
    setProcessing(false);
    setStatus("idle");
    stopTimer();
    stopAudioLevel();
  }, [stopTimer, stopAudioLevel]);

  const startWhisper = useCallback(async () => {
    setErrorMsg("");
    setStatus("connecting");

    const session = new WhisperSession({
      language: lang === "hi-IN" ? "hi-en" : "en-IN",
      onTranscript: (text) => {
        setFinalText((prev) => (prev ? `${prev.trimEnd()} ${text}` : text));
      },
      onStatusChange: (nextStatus) => {
        setStatus(nextStatus);
      },
      onProcessingChange: (busy) => {
        setProcessing(busy);
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setStatus("error");
        isListeningRef.current = false;
        audioRecorderRef.current?.stop();
        audioRecorderRef.current = null;
        stopTimer();
      },
    });
    whisperSessionRef.current = session;

    const ok = await session.connect();
    if (!ok) return;

    const recorder = new AudioChunkRecorder({
      onChunk: (wavBlob) => {
        session.sendChunk(wavBlob);
      },
      onLevel: (level) => {
        setAudioLevel(level);
      },
    });
    audioRecorderRef.current = recorder;

    try {
      await recorder.start();
      isListeningRef.current = true;
      setStatus("listening");
      startTimer();
    } catch (err) {
      session.close();
      whisperSessionRef.current = null;
      audioRecorderRef.current = null;
      setStatus("error");
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setErrorMsg(
          "Microphone access denied. Allow mic permission in your browser settings."
        );
      } else {
        setErrorMsg("Could not access microphone. Please check your device.");
      }
    }
  }, [lang, startTimer, stopTimer]);

  const handleToggleRecord = () => {
    if (isListening || status === "connecting" || status === "waking") {
      stopRecording();
    } else {
      setSavedId(null);
      if (engine === "browser") {
        startBrowserSpeech();
      } else {
        startWhisper();
      }
    }
  };

  const handleClear = () => {
    stopRecording();
    setFinalText("");
    setInterimText("");
    setTitle("");
    setSavedId(null);
    setStatus("idle");
    setElapsed(0);
  };

  const handleCopy = async () => {
    if (!fullText.trim()) return;
    await navigator.clipboard.writeText(fullText.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    const text = finalText.trim();
    if (!text) return;
    setSaving(true);
    try {
      const res = await fetch("/api/transcripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          title: title.trim() || undefined,
          language: lang === "hi-IN" ? "hi-en" : "en-IN",
          engine,
          durationSec: elapsed,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      const data = await res.json();
      setSavedId(data.id);
      addToast("Transcript saved!", "success");
    } catch {
      addToast("Failed to save transcript", "error");
    } finally {
      setSaving(false);
    }
  };

  // Stop on unmount
  useEffect(() => {
    return () => {
      stopRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusConfig: Record<
    Status,
    { label: string; color: string; dot?: string }
  > = {
    idle: { label: "Idle", color: "text-neutral-400" },
    requesting: {
      label: "Requesting mic...",
      color: "text-blue-500",
      dot: "bg-blue-500",
    },
    listening: {
      label: "Listening",
      color: "text-emerald-600 dark:text-emerald-400",
      dot: "bg-emerald-500",
    },
    waking: {
      label: "Waking up model...",
      color: "text-amber-600 dark:text-amber-400",
      dot: "bg-amber-500",
    },
    connecting: {
      label: "Connecting",
      color: "text-blue-500",
      dot: "bg-blue-500",
    },
    error: { label: "Error", color: "text-red-500", dot: "bg-red-500" },
  };
  const sc = statusConfig[status];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6 animate-fade-in-up">
      <Toast toasts={toasts} onDismiss={dismiss} />

      {/* ── Top control bar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <EngineToggle
          value={engine}
          onChange={(e) => {
            if (isListening) stopRecording();
            setEngine(e);
            setStatus("idle");
            setErrorMsg("");
          }}
          disabled={isListening}
        />

        {/* Language selector */}
        <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg p-1">
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => {
                if (isListening) stopRecording();
                setLang(opt.value);
              }}
              disabled={isListening}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 ${
                lang === opt.value
                  ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-sm"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Status badge ── */}
      <div className="flex items-center gap-2 h-5">
        {sc.dot && (
          <span className="relative flex h-2.5 w-2.5">
            {status === "listening" && (
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full ${sc.dot} opacity-75`}
              />
            )}
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${sc.dot}`} />
          </span>
        )}
        {status === "waking" && (
          <Loader2 size={12} className="text-amber-500 animate-spin" />
        )}
        <span className={`text-xs font-medium ${sc.color}`}>{sc.label}</span>
        {processing && (
          <span className="inline-flex items-center gap-1 text-[11px] text-violet-500">
            <Loader2 size={11} className="animate-spin" />
            Transcribing…
          </span>
        )}
        {isListening && (
          <span className="ml-auto text-xs font-mono text-neutral-400 tabular-nums">
            {formatTime(elapsed)}
          </span>
        )}
      </div>

      {/* ── Mic hero + audio level ── */}
      <div className="flex flex-col items-center gap-5 py-4">
        {/* Pulse rings + button */}
        <div className="relative flex items-center justify-center">
          {isListening && (
            <>
              <span
                className="absolute rounded-full border border-emerald-400/40 dark:border-emerald-500/30"
                style={{
                  width: 96,
                  height: 96,
                  animation: "pulse-ring 1.4s ease-out infinite",
                }}
              />
              <span
                className="absolute rounded-full border border-emerald-400/25 dark:border-emerald-500/20"
                style={{
                  width: 118,
                  height: 118,
                  animation: "pulse-ring 1.4s ease-out 0.35s infinite",
                }}
              />
            </>
          )}
          <button
            onClick={handleToggleRecord}
            aria-label={isListening ? "Stop recording" : "Start recording"}
            className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-400 focus-visible:ring-offset-2 ${
              isListening
                ? "bg-red-500 hover:bg-red-600 scale-105"
                : status === "requesting"
                ? "bg-violet-400 cursor-wait"
                : "bg-violet-600 hover:bg-violet-700 hover:scale-105 active:scale-95"
            }`}
          >
            {status === "requesting" ? (
              <Loader2 size={28} className="text-white animate-spin" />
            ) : isListening ? (
              <Square size={24} className="text-white fill-white" />
            ) : (
              <Mic size={28} className="text-white" strokeWidth={2} />
            )}
          </button>
        </div>

        {/* Audio level bars */}
        {isListening && (
          <div className="flex items-end gap-0.5 h-8">
            {Array.from({ length: 20 }).map((_, i) => {
              const threshold = (i / 20) * 100;
              const active = audioLevel > threshold;
              return (
                <div
                  key={i}
                  className={`w-1 rounded-full transition-all duration-75 ${
                    active
                      ? "bg-emerald-500"
                      : "bg-neutral-200 dark:bg-neutral-700"
                  }`}
                  style={{
                    height: `${20 + Math.sin((i / 20) * Math.PI) * 12}px`,
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Mic off label when idle */}
        {status === "idle" && !finalText && (
          <p className="text-xs text-neutral-400 dark:text-neutral-500">
            {engine === "browser"
              ? "Click to start recording"
              : "Click to wake up the Whisper model"}
          </p>
        )}
      </div>

      {/* ── Error banner ── */}
      {status === "error" && errorMsg && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm animate-fade-in-up">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── Waking up notice ── */}
      {status === "waking" && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-sm animate-fade-in-up">
          <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin" />
          <span>
            Waking up the Whisper model server on Hugging Face Spaces. This
            takes ~20 seconds on cold start. Whisper engine will be fully wired
            in Phase 5.
          </span>
        </div>
      )}

      {/* ── Live transcript canvas ── */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 shadow-sm flex flex-col min-h-[220px]">
        <div className="flex-1 px-5 py-4">
          {!fullText.trim() ? (
            <p className="text-sm text-neutral-300 dark:text-neutral-600 select-none">
              Your transcript will appear here as you speak…
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-neutral-900 dark:text-neutral-100">
              {finalText}
              {interimText && (
                <span className="text-neutral-400 dark:text-neutral-500">
                  {" "}
                  {interimText}
                  <span className="animate-blink ml-px">|</span>
                </span>
              )}
            </p>
          )}
        </div>

        {/* Canvas footer */}
        <div className="border-t border-neutral-100 dark:border-neutral-800 px-5 py-2.5 flex items-center justify-between">
          <span className="text-[11px] text-neutral-400">
            {wordCount > 0 ? `${wordCount} words` : "0 words"}
            {" · "}
            {finalText.length} chars
          </span>
          <div className="flex gap-1">
            <button
              onClick={handleCopy}
              disabled={!fullText.trim()}
              title="Copy"
              className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-300 disabled:opacity-30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {copied ? (
                <Check size={14} className="text-emerald-500" />
              ) : (
                <Copy size={14} />
              )}
            </button>
            <button
              onClick={handleClear}
              disabled={!fullText.trim() && status === "idle"}
              title="Clear"
              className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-red-500 disabled:opacity-30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Save action bar ── */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 px-5 py-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center shadow-sm">
        <input
          type="text"
          placeholder="Title (auto-generated if empty)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 text-sm bg-transparent outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-600 text-neutral-900 dark:text-neutral-100 focus:outline-none"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleSave}
            disabled={!finalText.trim() || saving}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Save size={14} />
            )}
            {saving ? "Saving…" : "Save Transcript"}
          </button>
        </div>
      </div>

      {/* ── Post-save link ── */}
      {savedId && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-sm animate-fade-in-up">
          <Check size={15} />
          <span>Transcript saved.</span>
          <button
            onClick={() => router.push("/dashboard")}
            className="ml-auto flex items-center gap-1 text-xs font-medium underline underline-offset-2 hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
          >
            View in Dashboard <ArrowRight size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

