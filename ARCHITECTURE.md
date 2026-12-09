# System Architecture

## 1. Overview

HinglishSTT is structured around a **Next.js App Router** web application deployed on Vercel, paired with **Neon PostgreSQL** via Prisma ORM and a dual-engine Speech-to-Text layer:

1. **Whisper AI Engine:** Client-side 16kHz PCM audio capture with Voice Activity Detection (VAD) streaming WAV phrases to `/api/transcribe`, backed by `whisper-large-v3` (Groq or Hugging Face Inference) and optional local `faster-whisper`.
2. **Browser Speech Engine:** Native `SpeechRecognition` API (`en-IN` / `hi-IN`) for zero-latency word-by-word interim streaming.

---

## 2. End-to-End Request & Audio Flow

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant A as AudioChunkRecorder (VAD)
    participant W as WhisperSession
    participant API as POST /api/transcribe
    participant LLM as Groq Whisper + Llama 3.1
    participant DB as Neon PostgreSQL

    U->>A: Start Recording (Whisper AI)
    A->>A: Capture 16kHz Mono PCM + 150ms pre-roll
    A->>A: Detect speech (RMS >= 0.014), wait for 550ms pause
    A->>W: Flush 44-byte RIFF WAV Blob
    W->>API: POST multipart/form-data (file, language, context)
    API->>LLM: Transcribe (whisper-large-v3, verbose_json, temp=0)
    LLM-->>API: Segments (filter no_speech_prob < 0.7, avg_logprob > -1.0)
    alt language == "hi-en" and Devanagari detected
        API->>LLM: Transliterate Devanagari -> Roman Hinglish (llama-3.1-8b-instant)
        LLM-->>API: Romanized Hinglish text
    end
    API-->>W: { text, language, provider }
    W-->>U: Append finalized phrase to TranscriptPanel
    U->>DB: Click Save -> POST /api/transcripts
```

---

## 3. Audio Capture & VAD Pipeline (`src/lib/audio.ts`)

| Parameter | Value | Purpose |
| :--- | :--- | :--- |
| **Target Sample Rate** | `16,000 Hz` | Native sample rate expected by Whisper models (downsampled if browser hardware uses 44.1/48 kHz) |
| **Pre-roll Buffer** | `150 ms` (2,400 samples) | Prepended on speech onset so initial consonants/syllables are never clipped |
| **Speech Threshold** | `0.014` RMS | Distinguishes active speech from ambient room noise |
| **Silence Hangover** | `550 ms` | Flushes the buffered phrase after a natural pause between sentences |
| **Minimum Utterance** | `450 ms` (7,200 samples) | Discards transient clicks/pops shorter than real speech |
| **Maximum Chunk** | `8.0 s` | Forces a flush during continuous monologues to bound latency |
| **Container Format** | `44-byte RIFF/WAV` (16-bit PCM) | Guarantees every chunk is self-contained and decodable independently |

---

## 4. Multilingual & Transliteration Design

Whisper models are trained to output Hindi in **Devanagari** (`मुझे Python आता है`) when auto-detected or set to `hi`, and to **translate** Hindi into English (`I know Python`) when forced to `language: "en"`.

To support **Romanized Hinglish** accurately without losing Hindi vocabulary:
- **`Hinglish` (`hi-en`):**
  - *Whisper AI:* Transcribes with `whisper-large-v3` (`verbose_json`, `temperature: 0`). If the output contains Devanagari characters (`/[\u0900-\u097F]/`), `transliterateDevanagariToHinglish()` converts only the Devanagari segments into Romanized Hinglish via `llama-3.1-8b-instant` while preserving English words verbatim. Pure English output bypasses the transliteration call.
  - *Browser Speech:* Uses `en-IN` (Indian English), which natively handles English and common Hinglish vocabulary in Latin script.
- **`Hindi (हिंदी)` (`hi-IN`):**
  - *Whisper AI:* Locks `language: "hi"` and skips transliteration to return Devanagari script.
  - *Browser Speech:* Uses `hi-IN` to return Devanagari script.

---

## 5. Database Schema (`prisma/schema.prisma`)

```prisma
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

The descending index on `createdAt` optimizes the default chronological listing in `GET /api/transcripts`.

---

## 6. API Contracts

### `GET /api/transcribe`
Returns Whisper provider availability (`{ ok: boolean, provider: "groq-whisper" | "hf-inference" | "self-hosted-whisper" | null }`). Used by the Voice Studio header to render the live backend health indicator.

### `POST /api/transcribe`
- **Input:** `multipart/form-data` with `file` (`audio/wav`), `language` (`"hi-en" | "hi-IN"`), and optional `prompt` (last 120 chars of prior transcript for continuity).
- **Output (`200 OK`):** `{ "text": string, "language": string, "provider": string }`

### `GET /api/transcripts`
- **Query Params:** `search` (case-insensitive match on `title` and `text`), `page` (default `1`), `limit` (default `10`).
- **Output (`200 OK`):** `{ "items": Transcript[], "total": number, "page": number, "totalPages": number }`

### `POST /api/transcripts`
- **Body:** `{ "text": string, "title"?: string, "language"?: string, "engine"?: string, "durationSec"?: number }`
- **Output (`201 Created`):** Created `Transcript` record (auto-generates `title` from the first 40 characters if omitted).

### `PUT /api/transcripts/[id]` & `DELETE /api/transcripts/[id]`
- Standard REST update (`title`, `text`, `language`) and deletion by `id`, returning `404` when the record does not exist.
