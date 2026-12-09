# Deployment Guide

This guide covers deploying the full application on free cloud tiers with **zero paid plans**:
1. **Database:** Neon (PostgreSQL)
2. **Web App + CRUD API + Whisper Proxy:** Vercel (Next.js)
3. **Open-Source Whisper Inference:** Hugging Face Serverless Inference API (`HF_TOKEN`, free) or Groq Whisper (`GROQ_API_KEY`, free) — no Docker/Pro plan required!

---

## Step 1: Deploy PostgreSQL on Neon
1. Create a free account at [neon.tech](https://neon.tech) and create a project.
2. Copy the **Connection String** (e.g. `postgresql://user:pass@ep-xxx.aws.neon.tech/neondb?sslmode=require`).

---

## Step 2: Get a Free Whisper Inference Key (Pick One)
- **Option A — Hugging Face (Uses `openai/whisper-large-v3-turbo` on HF):**
  1. Go to [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens).
  2. Create a free **Fine-grained** or **Read** token with **"Make calls to Inference Providers"** permission.
  3. Set `HF_TOKEN` in `.env` and Vercel Environment Variables.
- **Option B — Groq (Ultra-fast ~200ms `whisper-large-v3-turbo`):**
  1. Go to [console.groq.com/keys](https://console.groq.com/keys) (free, no credit card).
  2. Create an API key and set `GROQ_API_KEY` in `.env` and Vercel Environment Variables.

*(Optional local self-hosting: You can still run `whisper-service/` locally via `uvicorn main:app --port 8000` with `NEXT_PUBLIC_WHISPER_HTTP_URL` and `NEXT_PUBLIC_WHISPER_WS_URL` set in `.env`.)*

---

## Step 3: Deploy Next.js App on Vercel
1. Push this repository to GitHub.
2. Import the GitHub repo in [vercel.com/new](https://vercel.com/new).
3. Add the following **Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL`: Your Neon PostgreSQL connection string
   - `HF_TOKEN` (and/or `GROQ_API_KEY`): Your free Whisper inference key
4. Ensure `package.json` `build` runs `prisma generate && next build` (or set Vercel Build Command to `npx prisma generate && npm run build`).
5. Deploy and test the live Vercel URL:
   - Test **Browser Speech** mode (instant Web Speech API).
   - Test **Whisper AI** mode (streams 16kHz WAV chunks to `/api/transcribe`).
   - Save a transcript and verify Search, Edit, Delete, Copy, and Read Aloud on `/dashboard`.
