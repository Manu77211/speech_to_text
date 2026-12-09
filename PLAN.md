# Implementation Plan — Multilingual Real-Time Speech-to-Text App

> **Purpose:** This document is a complete, self-contained handoff and execution blueprint for building and deploying the **Procucev AI Tech Hiring Assignment** in 1 day. Any developer or AI assistant can pick up from any step below.

---

## 1. Assignment Requirements Checklist
- [ ] **Real-Time Multilingual Speech-to-Text:** User speaks a sentence in real time (e.g., Hindi + English / Hinglish code-switching) and sees live transcription.
- [ ] **Open-Source Self-Deployed STT Service:** `faster-whisper` running on Python FastAPI (Dockerized, deployed on Hugging Face Spaces).
- [ ] **Fallback / Fast Mode:** Browser Web Speech API (`SpeechRecognition`, `hi-IN` / `en-IN`) so live transcription always works even if the model server is cold-starting.
- [ ] **Relational Database:** PostgreSQL (Neon free tier) with Prisma ORM.
- [ ] **Dashboard with Full CRUD:** View, search, edit, delete, copy, and optionally play back (TTS) saved transcripts.
- [ ] **Deliverables:**
  - [ ] Public GitHub repository with clean commit history and `README.md`
  - [ ] Working live cloud deployment URL (Vercel + Neon + Hugging Face Spaces)

---

## 2. Tech Stack Decisions
| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend & REST API** | Next.js (App Router), TypeScript, Tailwind CSS | Fast to build, clean UI, instant Vercel deployment |
| **Database & ORM** | PostgreSQL (Neon) + Prisma ORM | Serverless Postgres, type-safe queries, zero-config migrations |
| **Primary STT Engine (Open Source)** | Python FastAPI + `faster-whisper` (`base` / `small`, `int8`) | Self-deployed open-source model; handles Hinglish with `initial_prompt` |
| **Fallback STT Engine** | Browser Web Speech API (`hi-IN` / `en-IN`) | Zero-latency interim results; guarantees working demo during cold starts |
| **Bonus TTS** | Browser `window.speechSynthesis` (or `edge-tts`) | Covers the "Text to Speech" mention in the prompt in ~15 mins |
| **Hosting** | Vercel (Next.js) + Neon (DB) + HF Spaces (Docker Whisper) | 100% free tier; HF Spaces provides 16 GB RAM for Whisper |

---

## 3. Target Repository Structure
```text
speech_to_text/
├── README.md                  # Project overview, setup, live demo & repo docs
├── PLAN.md                    # This build plan & progress tracker
├── ARCHITECTURE.md            # System design, audio pipeline, API & DB specs
├── DEPLOYMENT.md              # Step-by-step Neon, HF Spaces, and Vercel deploy guide
├── .env.example               # Environment variable template
├── prisma/
│   └── schema.prisma          # PostgreSQL Transcript model
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Shared header (Record | Dashboard) + toast provider
│   │   ├── page.tsx           # "/" Live Recorder page
│   │   ├── dashboard/
│   │   │   └── page.tsx       # "/dashboard" CRUD History page
│   │   └── api/
│   │       └── transcripts/
│   │           ├── route.ts       # GET (list + search + paginate), POST (create)
│   │           └── [id]/route.ts  # GET (one), PUT (update), DELETE (delete)
│   ├── components/
│   │   ├── Recorder.tsx       # Mic capture, engine toggle, live transcript box
│   │   ├── EngineToggle.tsx   # Switch between Self-hosted Whisper & Browser Speech
│   │   ├── TranscriptCard.tsx # Dashboard item with edit, delete, copy, TTS
│   │   └── Toast.tsx          # Lightweight notifications
│   └── lib/
│       ├── prisma.ts          # Singleton PrismaClient
│       ├── audio.ts           # AudioContext 16kHz mono PCM -> WAV chunk helper
│       └── whisperClient.ts   # WebSocket client + /health cold-start wakeup
└── whisper-service/
    ├── Dockerfile             # Pre-downloads faster-whisper model at build time
    ├── requirements.txt       # fastapi, uvicorn, faster-whisper, numpy, websockets
    └── main.py                # /health, POST /transcribe, WS /ws/transcribe
```

---

## 4. Step-by-Step Build Order

### Phase 1: Project Scaffold & Database (Hour 1)
- [x] **Step 1.1:** Initialize Next.js App Router + TypeScript + Tailwind in root:
  `npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir`
- [x] **Step 1.2:** Install dependencies:
  `npm install prisma @prisma/client lucide-react`
- [x] **Step 1.3:** Initialize Prisma (`npx prisma init`) and configure `prisma/schema.prisma`:
  ```prisma
  model Transcript {
    id          String   @id @default(cuid())
    title       String   @default("Untitled Recording")
    text        String   @db.Text
    language    String   @default("hi-en")
    engine      String   @default("whisper") // "whisper" | "browser"
    durationSec Float    @default(0)
    createdAt   DateTime @default(now())
    updatedAt   DateTime @updatedAt
  }
  ```
- [x] **Step 1.4:** Connect Neon PostgreSQL (`DATABASE_URL` in `.env`) and run `npx prisma migrate dev --name init`.
- [x] **Verify:** `npx prisma studio` opens and shows empty `Transcript` table.

### Phase 2: CRUD API & Dashboard Page (Hour 2)
- [x] **Step 2.1:** Create `src/lib/prisma.ts` (singleton pattern for Next.js hot reload).
- [x] **Step 2.2:** Implement `/api/transcripts/route.ts`:
  - `GET ?search=&page=1&limit=10`: case-insensitive `contains` filter on `text` and `title`, ordered by `createdAt desc`, returns `{ items, total, page, totalPages }`.
  - `POST`: validates non-empty `text`, auto-generates `title` from first ~40 chars if omitted, returns `201`.
- [x] **Step 2.3:** Implement `/api/transcripts/[id]/route.ts`:
  - `PUT`: updates `title`, `text`, or `language`.
  - `DELETE`: deletes record by `id`.
- [x] **Step 2.4:** Build `/dashboard` page (`src/app/dashboard/page.tsx`):
  - Search input (debounced), pagination / "Load More", empty state.
  - Each card/row: Title, timestamp, engine badge, language badge, transcript text.
  - Actions: **Edit** (inline or modal), **Delete** (with confirmation), **Copy**, and **Read Aloud (TTS)** via `window.speechSynthesis`.
- [x] **Verify:** Create, search, edit, and delete a test transcript via UI and confirm persistence on page refresh.

### Phase 3: Recorder Page + Browser Web Speech Fallback (Hour 3)
- [x] **Step 3.1:** Build `/` page (`src/app/page.tsx`) with `Recorder.tsx`:
  - Big Start / Stop microphone button with pulsing active state and status badge (`idle` | `connecting` | `listening` | `waking` | `error`).
  - Language selector: `Hinglish (hi-IN)` | `English (en-IN)`.
  - Live transcript box: **finalized text** in primary foreground color, **interim text** in muted grey.
  - **Save** button -> `POST /api/transcripts` -> toast notification + quick link to `/dashboard`.
  - Clear error banners for mic permission denied (`NotAllowedError`), missing mic, or unsupported browser.
- [x] **Step 3.2:** Wire Browser Web Speech API (`SpeechRecognition || webkitSpeechRecognition`) with `continuous = true`, `interimResults = true`.
- [x] **Checkpoint (MVP Complete):** Deploy to Vercel + Neon right now to verify production build and DB early.

### Phase 4: Self-Hosted `faster-whisper` Service (Hour 4)
- [x] **Step 4.1:** Create `whisper-service/main.py` using FastAPI:
  - Load `WhisperModel("small", device="cpu", compute_type="int8")` (configurable via `WHISPER_MODEL` env var; fallback to `base` if needed).
  - `GET /health`: returns `{ "status": "ok", "model": "..." }`.
  - `WS /ws/transcribe`: accepts **16kHz mono 16-bit PCM (or WAV) chunks** every 2–3 seconds, runs `model.transcribe(..., vad_filter=True, language=None, initial_prompt="Aaj mera interview hai for the AI engineer role, mujhe Python aur React aata hai.")`, and emits JSON `{ "type": "transcript", "text": "...", "language": "...", "is_final": true }`.
  - `POST /transcribe`: single-file upload endpoint for testing with `curl` or Swagger `/docs`.
  - Enable CORS for `localhost:3000` and the Vercel production URL.
- [x] **Step 4.2:** Create `whisper-service/requirements.txt` and `whisper-service/Dockerfile` (pre-downloading the Whisper model during `docker build` so container startup is fast).
- [ ] **Step 4.3:** Test locally with Docker or `uvicorn main:app --port 8000`, then deploy `/whisper-service` to **Hugging Face Spaces (Docker SDK)**.

### Phase 5: Wire Whisper Engine into Next.js (Hour 5)
- [x] **Step 5.1:** Create `src/lib/audio.ts` using `AudioContext` (16kHz) + `ScriptProcessorNode` / `AudioWorklet` to capture raw PCM and package 2.5-second WAV chunks.
  > **Why WAV/PCM instead of `MediaRecorder` WebM?** `MediaRecorder` only puts the EBML/WebM header in chunk #0. Chunks 1, 2, 3+ fail to decode independently in `faster-whisper`. Sending 16kHz PCM/WAV chunks avoids this bug completely.
- [x] **Step 5.2:** Create `src/lib/whisperClient.ts` + `src/app/api/transcribe/route.ts` (supports both `/api/transcribe` via `HF_TOKEN`/`GROQ_API_KEY` on Vercel and optional self-hosted `WS /ws/transcribe`).
- [x] **Step 5.3:** Add `EngineToggle.tsx` on `/` (`Whisper AI` | `Browser Speech`).

### Phase 6: Final Polish & Submission (Hour 6)
- [ ] **Step 6.1:** Test end-to-end on the **live Vercel URL** (both engines, Hinglish speech, Save, Search, Edit, Delete, Read Aloud).
- [ ] **Step 6.2:** Update `README.md` with the final live URL, GitHub repo link, and screenshots.
- [ ] **Step 6.3:** Push final commit to `main`.

---

## 5. Handoff Notes for Next Agent / Session
If you are resuming this project:
1. Check `git status` and existing folders (`src/`, `prisma/`, `whisper-service/`) to see which Phase above is already complete.
2. Read `ARCHITECTURE.md` before modifying the audio streaming or WebSocket protocol.
3. Read `DEPLOYMENT.md` before changing environment variables or CORS settings.
