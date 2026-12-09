# System Architecture

## 1. High-Level Overview

The application is split into two deployable services plus a managed serverless database:

1. **Web App & CRUD API (`Next.js` on Vercel):** Serves the Recorder UI (`/`), History Dashboard (`/dashboard`), and REST API (`/api/transcripts`) backed by PostgreSQL.
2. **Self-Hosted Open-Source STT Service (`FastAPI + faster-whisper` on Hugging Face Spaces):** Handles real-time multilingual (Hindi + English) speech-to-text over WebSockets using an open-source Whisper model.
3. **Database (`PostgreSQL` on Neon):** Stores all saved transcriptions and metadata.

```mermaid
flowchart LR
    User["User (Browser Mic)"] -->|16kHz PCM/WAV over WSS| Whisper["FastAPI + faster-whisper\n(HF Spaces Docker)"]
    User -->|Fallback: Web Speech API| BrowserAPI["Browser SpeechRecognition\n(hi-IN / en-IN)"]
    User -->|HTTPS REST| NextAPI["Next.js App Router\n(Vercel)"]
    NextAPI -->|Prisma ORM| DB[("PostgreSQL\n(Neon)")]
```

---

## 2. Real-Time Audio & Transcription Flow

### Engine 1: Self-Hosted Open-Source Whisper (Primary)
Vercel serverless functions do not support persistent WebSocket servers, and free-tier PaaS instances (512 MB RAM) cannot hold Whisper in memory. Therefore, the browser connects **directly** to the Dockerized FastAPI service hosted on Hugging Face Spaces (16 GB RAM free tier).

1. **Cold-Start Check:** Before opening the WebSocket, the browser calls `GET {NEXT_PUBLIC_WHISPER_HTTP_URL}/health` with retry/backoff. If the container is waking up, the UI displays `"Waking up Whisper server..."`.
2. **Audio Capture (16kHz Mono PCM -> WAV):**
   - Browser opens `navigator.mediaDevices.getUserMedia({ audio: true })`.
   - `AudioContext` (sampleRate: `16000`) captures raw `Float32Array` samples and converts them to 16-bit signed PCM (`Int16Array`).
   - Every ~2.5 seconds (or when speech energy crosses a threshold and pauses), the client prepends a 44-byte WAV header and sends the binary buffer over `WSS /ws/transcribe`.
   - *Design rationale:* Using 16kHz WAV chunks avoids the `MediaRecorder` WebM header bug where only chunk 0 contains the EBML container header and subsequent chunks fail to decode.
3. **Server Inference (`faster-whisper`):**
   - Model: `small` (or `base` if lower latency is needed), `device="cpu"`, `compute_type="int8"`.
   - Parameters: `vad_filter=True`, `language=None` (auto-detect), and `initial_prompt="Aaj mera interview hai for the AI engineer role, mujhe Python aur React aata hai."` to bias Whisper toward natural Hindi + English (Hinglish) code-switching.
   - Server responds with JSON:
     ```json
     {
       "type": "transcript",
       "text": "Haan mujhe React aur Python dono aate hain",
       "language": "hi",
       "is_final": true
     }
     ```

### Engine 2: Browser Web Speech API (Fallback)
- Uses `window.SpeechRecognition || window.webkitSpeechRecognition` with `continuous = true`, `interimResults = true`, and selectable `lang` (`hi-IN` or `en-IN`).
- Streams interim words (grey) and finalized sentences (solid) with zero server latency.
- Acts as an instant fallback if the user is on a restricted network or while the self-hosted Whisper container is warming up.

---

## 3. Database Schema (Prisma + PostgreSQL)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Transcript {
  id          String   @id @default(cuid())
  title       String   @default("Untitled Recording")
  text        String   @db.Text
  language    String   @default("hi-en")
  engine      String   @default("whisper")
  durationSec Float    @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([createdAt(sort: Desc)])
}
```

---

## 4. REST API Contract (Next.js Route Handlers)

### `GET /api/transcripts`
- **Query Params:** `search` (optional string), `page` (default `1`), `limit` (default `10`).
- **Response (`200 OK`):**
  ```json
  {
    "items": [
      {
        "id": "cm...",
        "title": "Haan mujhe React aur Python...",
        "text": "Haan mujhe React aur Python dono aate hain.",
        "language": "hi-en",
        "engine": "whisper",
        "durationSec": 4.2,
        "createdAt": "2026-12-09T07:30:00.000Z",
        "updatedAt": "2026-12-09T07:30:00.000Z"
      }
    ],
    "total": 1,
    "page": 1,
    "totalPages": 1
  }
  ```

### `POST /api/transcripts`
- **Body:** `{ "text": string, "title"?: string, "language"?: string, "engine"?: string, "durationSec"?: number }`
- **Validation:** `text` must be non-empty after trimming.
- **Response (`201 Created`):** Created `Transcript` object.

### `PUT /api/transcripts/[id]`
- **Body:** `{ "title"?: string, "text"?: string, "language"?: string }`
- **Response (`200 OK`):** Updated `Transcript` object (`404` if not found).

### `DELETE /api/transcripts/[id]`
- **Response (`200 OK`):** `{ "deleted": true, "id": "..." }` (`404` if not found).

---

## 5. Whisper Microservice API Contract

### `GET /health`
- **Response (`200 OK`):** `{ "status": "ok", "model": "small", "compute_type": "int8" }`

### `POST /transcribe`
- **Body:** `multipart/form-data` with `file` (WAV/WEBM/MP3).
- **Response (`200 OK`):** `{ "text": "...", "language": "hi", "duration": 2.5 }`

### `WS /ws/transcribe`
- **Client -> Server:** Binary frames containing 16kHz mono 16-bit WAV/PCM audio chunks.
- **Server -> Client:** JSON text frames:
  ```json
  { "type": "transcript", "text": "...", "language": "hi", "is_final": true }
  ```
  or on error:
  ```json
  { "type": "error", "message": "..." }
  ```
