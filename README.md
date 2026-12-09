# HinglishSTT — Real-Time Multilingual Speech-to-Text

A full-stack, real-time **Speech-to-Text** web application built for multilingual **Hindi + English (Hinglish)** speech, featuring dual transcription engines (**Whisper AI** and **Browser Web Speech API**), **PostgreSQL** persistence via Prisma ORM, and a full **CRUD Dashboard** with Text-to-Speech playback.

- **Repository:** [github.com/Manu77211/speech_to_text](https://github.com/Manu77211/speech_to_text)
- **Live Application:** *(Deployed on Vercel — configure `DATABASE_URL` and `GROQ_API_KEY` or `HF_TOKEN`)*

---

## Key Capabilities

- **Real-Time Multilingual Transcription:** Supports **Hinglish** (Romanized Hindi + English code-switching) and **Hindi (हिंदी)** (Devanagari).
- **Dual-Engine Pipeline:**
  - **Whisper AI (`whisper-large-v3`):** Captures 16kHz mono PCM audio with client-side Voice Activity Detection (VAD), flushes complete phrases on natural pauses, filters low-confidence/silent segments, and transliterates Devanagari into natural Romanized Hinglish when `Hinglish` mode is active.
  - **Browser Speech (`SpeechRecognition`):** Zero-latency streaming fallback using the Web Speech API (`en-IN` for Hinglish/English, `hi-IN` for Devanagari Hindi) with live interim text.
- **Transcription History Dashboard (`/dashboard`):**
  - Full **CRUD** operations backed by PostgreSQL (`Create`, `Read`, `Update`, `Delete` + bulk delete).
  - Debounced search (300ms) with match highlighting, filters (engine, language, date range), sorting, and Table / Card views.
  - Right-side edit drawer, optimistic UI updates with rollback, CSV / TXT export, and **Read Aloud (TTS)** via `window.speechSynthesis`.

---

## System Architecture

```mermaid
flowchart LR
    Mic["Browser Microphone"] -->|"AudioContext 16kHz PCM + VAD -> WAV"| WhisperClient["Whisper Client"]
    Mic -->|"Web Speech API (en-IN / hi-IN)"| BrowserSTT["Browser Speech Engine"]

    WhisperClient -->|"POST /api/transcribe"| NextAPI["Next.js Route Handlers (Vercel)"]
    WhisperClient -.->|"Optional Local WS /ws/transcribe"| LocalWhisper["FastAPI + faster-whisper (Docker)"]

    NextAPI -->|"whisper-large-v3 + Llama 3.1 Transliteration"| Inference["Groq / Hugging Face Inference"]
    NextAPI -->|"Prisma ORM"| Postgres[("PostgreSQL (Neon)")]
```

For full sequence diagrams, audio pipeline details, and API contracts, see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## Engineering Tradeoffs & Design Decisions

| Decision | Chosen Approach | Alternative Considered | Rationale |
| :--- | :--- | :--- | :--- |
| **Audio Chunking** | 16kHz mono PCM packaged into 44-byte **WAV** blobs via `AudioContext` | `MediaRecorder` WebM timeslices | `MediaRecorder` writes the EBML header only in chunk #0; subsequent chunks fail to decode independently in Whisper. |
| **Chunk Boundaries** | **VAD pause-based flushing** (550ms silence hangover, 150ms pre-roll, 8s cap) | Fixed 2–3s timer slicing | Fixed slicing chops words mid-syllable and causes hallucinations; phrase-level flushing preserves word context. |
| **Hinglish Output** | `whisper-large-v3` auto-detect + fast **Devanagari → Roman transliteration** | Forcing `language: "en"` on Whisper | Forcing `en` makes Whisper *translate* Hindi to English (*"Mujhe Python aata hai"* → *"I know Python"*); transliteration preserves exact Hinglish wording. |
| **Cloud Inference** | Next.js `/api/transcribe` proxy to **Groq / HF Inference** + optional local `faster-whisper` | Self-hosted Docker container on free-tier PaaS | Free-tier PaaS (512 MB RAM) OOMs on `faster-whisper-small`, and Vercel serverless does not host persistent WebSockets. |
| **Database** | **PostgreSQL (Neon)** + **Prisma 6** | SQLite / local file | Serverless Postgres scales cleanly on Vercel with type-safe migrations and indexed `createdAt` queries. |

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, Sonner, `next-themes`
- **Backend API:** Next.js Route Handlers (`/api/transcribe`, `/api/transcripts`, `/api/transcripts/[id]`)
- **Speech & Transliteration:** Groq (`whisper-large-v3` + `llama-3.1-8b-instant`), Hugging Face Inference (`openai/whisper-large-v3-turbo`), Browser Web Speech API, optional Python FastAPI + `faster-whisper`
- **Database:** PostgreSQL (Neon) with Prisma ORM

---

## Project Structure

```text
├── prisma/
│   └── schema.prisma              # PostgreSQL Transcript model & indexes
├── src/
│   ├── app/
│   │   ├── page.tsx               # "/" Voice Studio (two-column recorder UI)
│   │   ├── dashboard/page.tsx     # "/dashboard" History CRUD, stats, filters
│   │   └── api/
│   │       ├── transcribe/route.ts         # GET health, POST Whisper + transliteration
│   │       └── transcripts/
│   │           ├── route.ts                # GET list/search/paginate, POST create
│   │           └── [id]/route.ts           # PUT update, DELETE remove
│   ├── components/                # Modular UI components (AppShell, MicButton, Waveform, etc.)
│   ├── hooks/
│   │   ├── useRecorder.ts         # Mic state, Spacebar shortcut, dual-engine orchestration
│   │   └── useTranscripts.ts      # Debounced search, filters, optimistic CRUD, TTS, export
│   ├── lib/
│   │   ├── audio.ts               # 16kHz downsampling, VAD phrase detection, WAV encoder
│   │   ├── whisperClient.ts       # Sequential HTTP / optional WebSocket client
│   │   ├── prisma.ts              # Singleton PrismaClient
│   │   └── highlight.tsx          # Search match highlighting & relative time formatting
│   └── types/transcript.ts        # Shared TypeScript interfaces
└── whisper-service/               # Optional self-hosted FastAPI + faster-whisper service
```

---

## Local Setup

### Prerequisites
- Node.js 18+
- PostgreSQL database URL (e.g., [Neon](https://neon.tech))
- Free [Groq API key](https://console.groq.com/keys) (`GROQ_API_KEY`) or [Hugging Face token](https://huggingface.co/settings/tokens) (`HF_TOKEN`)

### Installation
```bash
git clone https://github.com/Manu77211/speech_to_text.git
cd speech_to_text
cp .env.example .env
```

Configure `.env`:
```env
DATABASE_URL="postgresql://..."
GROQ_API_KEY="gsk_..."
```

Run database migrations and start the development server:
```bash
npm install
npx prisma migrate dev --name init
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/transcribe` | Returns Whisper backend readiness and active provider |
| `POST` | `/api/transcribe` | Transcribes a 16kHz WAV chunk and transliterates Hinglish if enabled |
| `GET` | `/api/transcripts?search=&page=1&limit=10` | Lists transcripts ordered by `createdAt desc` with search & pagination |
| `POST` | `/api/transcripts` | Persists a new transcript (`201 Created`) |
| `PUT` | `/api/transcripts/[id]` | Updates `title`, `text`, or `language` |
| `DELETE` | `/api/transcripts/[id]` | Deletes a transcript by `id` |

---

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete Neon + Vercel deployment guide.
