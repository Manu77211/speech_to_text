export interface WhisperSessionOptions {
  language: string;
  onTranscript: (text: string) => void;
  onStatusChange: (status: "waking" | "connecting" | "listening" | "error") => void;
  onProcessingChange?: (processing: boolean) => void;
  onError: (message: string) => void;
}

export class WhisperSession {
  private ws: WebSocket | null = null;
  private useWebSocket = false;
  private queue: Blob[] = [];
  private isFlushing = false;
  private closed = false;
  private recentContext = "";
  private options: WhisperSessionOptions;

  constructor(options: WhisperSessionOptions) {
    this.options = options;
  }

  async connect(): Promise<boolean> {
    const httpUrl = process.env.NEXT_PUBLIC_WHISPER_HTTP_URL?.trim();
    const wsUrl = process.env.NEXT_PUBLIC_WHISPER_WS_URL?.trim();

    // Try direct self-hosted WebSocket first if configured and reachable
    if (httpUrl && wsUrl) {
      this.options.onStatusChange("connecting");
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1500);
        const healthRes = await fetch(`${httpUrl.replace(/\/$/, "")}/health`, {
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (healthRes.ok) {
          const connected = await this.openWebSocket(wsUrl);
          if (connected) {
            this.useWebSocket = true;
            this.options.onStatusChange("listening");
            return true;
          }
        }
      } catch {
        // Local/self-hosted server not running; fall back to /api/transcribe
      }
    }

    // Cloud / Vercel mode: use Next.js POST /api/transcribe (HF Inference / Groq)
    this.useWebSocket = false;
    this.options.onStatusChange("listening");
    return true;
  }

  private openWebSocket(wsBaseUrl: string): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const url = `${wsBaseUrl.replace(/\/$/, "")}/ws/transcribe`;
        const ws = new WebSocket(url);
        let settled = false;

        ws.onopen = () => {
          settled = true;
          this.ws = ws;
          resolve(true);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data as string) as {
              type?: string;
              text?: string;
              message?: string;
            };
            if (msg.type === "transcript" && msg.text?.trim()) {
              this.options.onTranscript(msg.text.trim());
            } else if (msg.type === "error" && msg.message) {
              this.options.onError(msg.message);
            }
          } catch {
            // ignore malformed frames
          }
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            resolve(false);
          } else if (!this.closed) {
            this.options.onError("Whisper WebSocket connection dropped.");
          }
        };

        ws.onclose = () => {
          this.ws = null;
        };
      } catch {
        resolve(false);
      }
    });
  }

  sendChunk(wavBlob: Blob): void {
    if (this.closed) return;

    if (this.useWebSocket && this.ws && this.ws.readyState === WebSocket.OPEN) {
      wavBlob.arrayBuffer().then((buf) => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(buf);
        }
      });
      return;
    }

    // Sequential HTTP queue for /api/transcribe
    this.queue.push(wavBlob);
    if (!this.isFlushing) {
      this.flushQueue();
    }
  }

  private async flushQueue(): Promise<void> {
    this.isFlushing = true;
    this.options.onProcessingChange?.(true);

    while (this.queue.length > 0) {
      const chunk = this.queue.shift();
      if (!chunk) continue;

      try {
        const formData = new FormData();
        formData.append("file", chunk, "chunk.wav");
        formData.append("language", this.options.language);
        if (this.recentContext) {
          formData.append("prompt", this.recentContext);
        }

        const res = await fetch("/api/transcribe", {
          method: "POST",
          body: formData,
        });

        const data = (await res.json()) as { text?: string; error?: string };

        if (!res.ok) {
          this.options.onError(data.error || `Transcription failed (${res.status})`);
          if (res.status === 503) {
            this.queue = [];
            break;
          }
          continue;
        }

        const cleaned = (data.text ?? "").trim();
        const lower = cleaned.toLowerCase().replace(/[.!,?]/g, "");
        const HALLUCINATIONS = new Set([
          "",
          "thank you",
          "thanks for watching",
          "you",
          "bye",
          "subtitles by",
        ]);
        if (cleaned && !HALLUCINATIONS.has(lower)) {
          this.recentContext = `${this.recentContext} ${cleaned}`.trim().slice(-120);
          this.options.onTranscript(cleaned);
        }
      } catch (err) {
        this.options.onError(
          err instanceof Error ? err.message : "Network error sending audio chunk"
        );
      }
    }

    this.isFlushing = false;
    this.options.onProcessingChange?.(false);
  }

  close(): void {
    this.closed = true;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
