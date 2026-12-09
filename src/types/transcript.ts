export type Engine = "whisper" | "browser";

export type Lang = "hi-en" | "hi-IN";

export type RecorderStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "processing"
  | "error";

export type BackendHealth = "checking" | "healthy" | "slow" | "down";

export interface TranscriptItem {
  id: string;
  title: string;
  text: string;
  language: string;
  engine: string;
  durationSec: number;
  createdAt: string;
  updatedAt: string;
}
