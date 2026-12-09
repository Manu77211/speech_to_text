"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AudioChunkRecorder } from "@/lib/audio";
import { WhisperSession } from "@/lib/whisperClient";
import type {
  BackendHealth,
  Engine,
  Lang,
  RecorderStatus,
} from "@/types/transcript";

export function useRecorder() {
  const router = useRouter();

  const [engine, setEngine] = useState<Engine>("browser");
  const [lang, setLang] = useState<Lang>("hi-en");
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [finalText, setFinalText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [whisperHealth, setWhisperHealth] = useState<BackendHealth>("checking");

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isListeningRef = useRef(false);
  const audioRecorderRef = useRef<AudioChunkRecorder | null>(null);
  const whisperSessionRef = useRef<WhisperSession | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const levelCtxRef = useRef<AudioContext | null>(null);

  const isListening = status === "listening" || status === "processing";
  const fullText = finalText + (interimText ? (finalText ? " " : "") + interimText : "");
  const trimmedFinal = finalText.trim();
  const wordCount = trimmedFinal ? trimmedFinal.split(/\s+/).length : 0;
  const charCount = trimmedFinal.length;

  // Check Whisper backend health on mount
  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      const start = performance.now();
      try {
        const res = await fetch("/api/transcribe");
        const data = (await res.json()) as { ok?: boolean };
        const latency = performance.now() - start;
        if (!active) return;
        if (res.ok && data.ok) {
          setWhisperHealth(latency > 1500 ? "slow" : "healthy");
        } else {
          setWhisperHealth("down");
        }
      } catch {
        if (active) setWhisperHealth("down");
      }
    };
    checkHealth();
    return () => {
      active = false;
    };
  }, []);

  const startTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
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

  const startAudioLevel = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      levelCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      const tick = () => {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setAudioLevel(Math.min(100, avg * 2.2));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // non-fatal
    }
  }, []);

  const stopAudioLevel = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    setAudioLevel(0);
    if (levelCtxRef.current) {
      levelCtxRef.current.close().catch(() => {});
      levelCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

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

  const startBrowserSpeech = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus("error");
      setErrorMsg("Web Speech API is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    const rec = new SR();
    // Hinglish (Auto) works best with en-IN in Chrome (recognizes English + Romanized Hindi)
    rec.lang = lang === "hi-IN" ? "hi-IN" : "en-IN";
    rec.continuous = true;
    rec.interimResults = true;
    recognitionRef.current = rec;

    rec.onstart = () => {
      isListeningRef.current = true;
      setErrorMsg("");
      setStatus("listening");
      if (!timerRef.current) {
        startTimer();
        startAudioLevel();
      }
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
        isListeningRef.current = false;
        setStatus("error");
        setErrorMsg("Mic blocked - allow access in browser settings");
      } else if (e.error !== "no-speech") {
        isListeningRef.current = false;
        setStatus("error");
        setErrorMsg(`Speech recognition error: ${e.error}`);
      }
    };

    rec.onend = () => {
      if (isListeningRef.current) {
        try {
          rec.start();
        } catch {
          // already stopped
        }
      }
    };

    setStatus("connecting");
    try {
      rec.start();
    } catch {
      setStatus("error");
      setErrorMsg("Could not start microphone. Is another app using it?");
    }
  }, [lang, startTimer, startAudioLevel]);

  const startWhisper = useCallback(async () => {
    setErrorMsg("");
    setStatus("connecting");

    const session = new WhisperSession({
      language: lang,
      onTranscript: (text) => {
        setFinalText((prev) => (prev ? `${prev.trimEnd()} ${text}` : text));
      },
      onStatusChange: (next) => {
        if (next === "waking") setStatus("connecting");
        else if (next === "error") setStatus("error");
        else setStatus(next);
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
      onChunk: (wavBlob) => session.sendChunk(wavBlob),
      onLevel: (level) => setAudioLevel(level),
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
        setErrorMsg("Mic blocked - allow access in browser settings");
      } else {
        setErrorMsg("Could not access microphone. Please check your device.");
      }
    }
  }, [lang, startTimer, stopTimer]);

  const toggleRecording = useCallback(() => {
    if (isListening || status === "connecting") {
      stopRecording();
    } else if (engine === "browser") {
      startBrowserSpeech();
    } else {
      startWhisper();
    }
  }, [isListening, status, engine, stopRecording, startBrowserSpeech, startWhisper]);

  // Spacebar shortcut to toggle recording
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") {
        return;
      }
      e.preventDefault();
      toggleRecording();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleRecording]);

  useEffect(() => {
    return () => {
      stopRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClear = useCallback(() => {
    stopRecording();
    setFinalText("");
    setInterimText("");
    setTitle("");
    setElapsed(0);
    setErrorMsg("");
    setStatus("idle");
  }, [stopRecording]);

  const handleCopy = useCallback(async () => {
    if (!fullText.trim()) return;
    await navigator.clipboard.writeText(fullText.trim());
    toast.success("Copied to clipboard");
  }, [fullText]);

  const handleDownload = useCallback(() => {
    if (!trimmedFinal) return;
    const blob = new Blob([trimmedFinal], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title.trim() || "transcript").replace(/[^a-z0-9-_]+/gi, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded .txt");
  }, [trimmedFinal, title]);

  const handleSave = useCallback(async () => {
    if (!trimmedFinal) return;
    setSaving(true);
    try {
      const res = await fetch("/api/transcripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmedFinal,
          title: title.trim() || undefined,
          language: lang,
          engine,
          durationSec: elapsed,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      toast.success("Transcript saved to history", {
        action: {
          label: "View in dashboard",
          onClick: () => router.push("/dashboard"),
        },
      });
    } catch {
      toast.error("Failed to save transcript");
    } finally {
      setSaving(false);
    }
  }, [trimmedFinal, title, lang, engine, elapsed, router]);

  return {
    engine,
    setEngine,
    lang,
    setLang,
    status,
    errorMsg,
    finalText,
    interimText,
    fullText,
    title,
    setTitle,
    saving,
    elapsed,
    audioLevel,
    processing,
    whisperHealth,
    isListening,
    wordCount,
    charCount,
    toggleRecording,
    stopRecording,
    handleClear,
    handleCopy,
    handleDownload,
    handleSave,
  };
}
