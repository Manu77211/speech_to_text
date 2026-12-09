# Multilingual Real-Time Speech-to-Text (Hinglish STT)

A full-stack real-time **Speech-to-Text** web application supporting multilingual speech (such as **Hindi + English / Hinglish** code-switching), powered by a **self-deployed open-source `faster-whisper` service** with a **Browser Web Speech API** fallback, **PostgreSQL** persistence, and a full **CRUD Dashboard** (including Text-to-Speech playback).

> **Live Demo:** `[Add Vercel Deployment URL here]`  
> **Whisper Service Health:** `[Add Hugging Face Spaces URL here]/health`

---

## Features

- **Real-Time Multilingual Transcription:** Speak naturally in Hindi, English, or mixed Hinglish and watch text appear live.
- **Dual-Engine Architecture:**
  - **Self-Hosted Whisper (Open Source):** Python FastAPI + `faster-whisper` (`int8` quantized) streamed over WebSockets with Hinglish `initial_prompt` tuning and Silero VAD filtering.
  - **Browser Speech (Fast Fallback):** Zero-latency Web Speech API (`hi-IN` / `en-IN`) with interim + finalized text display.
- **Transcription History Dashboard (`/dashboard`):**
  - Full **CRUD** operations (Create on save, Read/List, Update/Edit title & text, Delete with confirmation).
  - Live search filtering and pagination.
  - One-click **Copy** and **Read Aloud (Text-to-Speech)** playback.
- **Cold-Start Resilience:** Automatic `/health` check and status indicator when the open-source model container wakes from sleep.

---

## Tech Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS
- **Backend API:** Next.js Route Handlers + Python FastAPI (`whisper-service`)
- **Speech-to-Text:** `faster-whisper` (CTranslate2) + Web Speech API fallback
- **Database:** PostgreSQL (Neon) with Prisma ORM
- **Deployment:** Vercel (Web App) + Hugging Face Spaces (Docker STT Service)

---

## Architecture

```mermaid
flowchart LR
    Mic["Browser Mic (16kHz PCM/WAV)"] -->|WSS /ws/transcribe| Whisper["FastAPI + faster-whisper\n(Docker / HF Spaces)"]
    Mic -->|Fallback| WebSpeech["Browser Web Speech API"]
    WebApp["Next.js App & API\n(Vercel)"] -->|Prisma ORM| Postgres[("PostgreSQL\n(Neon)")]
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed audio pipeline, WebSocket protocol, and API contracts.

---

## Local Setup

### Prerequisites
- Node.js 18+
- Python 3.10+ (or Docker)
- A PostgreSQL database URL (e.g., free [Neon](https://neon.tech) instance)

### 1. Clone & Configure Environment
```bash
git clone <your-repo-url>
cd speech_to_text
cp .env.example .env
```
Fill in `DATABASE_URL` in `.env`.

### 2. Run the Next.js Web App
```bash
npm install
npx prisma migrate dev --name init
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 3. Run the Self-Hosted Whisper Service
```bash
cd whisper-service
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```
Or with Docker:
```bash
cd whisper-service
docker build -t whisper-service .
docker run -p 8000:8000 whisper-service
```

---

## API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/transcripts?search=&page=` | List, search, and paginate saved transcripts |
| `POST` | `/api/transcripts` | Save a new transcript |
| `PUT` | `/api/transcripts/[id]` | Update transcript title, text, or language |
| `DELETE` | `/api/transcripts/[id]` | Delete a transcript |
| `GET` | `{WHISPER_URL}/health` | Check Whisper model server readiness |
| `WS` | `{WHISPER_WS_URL}/ws/transcribe` | Stream 16kHz WAV/PCM chunks for live STT |

---

## Known Limitations & Future Improvements
- **Free-tier cold starts:** Hugging Face Spaces sleeps after inactivity; the UI automatically polls `/health` and shows a wakeup banner while starting.
- **Speaker diarization:** Currently single-speaker; future work could add `pyannote-audio` diarization.
- **Authentication:** No user login in this version; adding NextAuth/Clerk would isolate transcripts per user.
- **Audio archiving:** Only transcribed text is stored in PostgreSQL; raw audio could be stored in S3/R2 for playback.
