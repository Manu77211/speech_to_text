# Deployment Guide

This guide covers deploying **HinglishSTT** on free-tier cloud infrastructure:
- **Web App & API:** Vercel (Next.js App Router)
- **Database:** Neon (Serverless PostgreSQL)
- **Whisper Inference:** Groq (`whisper-large-v3` + `llama-3.1-8b-instant`) or Hugging Face Serverless Inference API

---

## 1. Provision PostgreSQL on Neon
1. Create a project at [neon.tech](https://neon.tech).
2. Copy the pooled PostgreSQL connection string (`postgresql://...?sslmode=require`).
3. Apply the Prisma schema to the production database:
   ```bash
   npx prisma migrate deploy
   ```

---

## 2. Configure Whisper Inference Credentials
Choose one provider for `/api/transcribe`:

- **Groq (Recommended):**
  1. Generate an API key at [console.groq.com/keys](https://console.groq.com/keys).
  2. Set `GROQ_API_KEY` in `.env` and Vercel Environment Variables.
  3. Enables `whisper-large-v3` transcription, segment-level `no_speech_prob` filtering, and automatic Devanagari-to-Hinglish transliteration.

- **Hugging Face Inference API:**
  1. Generate a token with Inference permissions at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens).
  2. Set `HF_TOKEN` in `.env` and Vercel Environment Variables.

*(Optional local self-hosting: Run `uvicorn main:app --host 0.0.0.0 --port 8000` inside `whisper-service/` and set `NEXT_PUBLIC_WHISPER_HTTP_URL` / `NEXT_PUBLIC_WHISPER_WS_URL` in `.env`.)*

---

## 3. Deploy to Vercel
1. Push the repository to GitHub (`https://github.com/Manu77211/speech_to_text`).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Configure **Environment Variables**:
   - `DATABASE_URL` — Neon PostgreSQL connection string
   - `GROQ_API_KEY` (and/or `HF_TOKEN`) — Whisper inference key
4. The `build` script in `package.json` runs `prisma generate && next build` automatically.
5. Deploy and verify:
   - `/` — Verify **Browser Speech** and **Whisper AI** health dot (`Ready`), record a Hinglish phrase, and save.
   - `/dashboard` — Verify search, filters, inline edit sheet, CSV/TXT export, Read Aloud (TTS), and delete.
