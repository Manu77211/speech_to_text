---
title: Hinglish Whisper STT
emoji: 🎙
colorFrom: violet
colorTo: indigo
sdk: gradio
app_file: main.py
pinned: false
---

# Hinglish Speech-to-Text API

Self-hosted `faster-whisper` (`small`, `int8`, CPU) served via `gradio.Server` (a FastAPI subclass).

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Returns `{"status":"ok","model":"small"}` |
| `POST` | `/transcribe` | Upload a WAV/MP3 file, returns transcript JSON |
| `WS` | `/ws/transcribe` | Stream 16kHz mono 16-bit WAV chunks, receive JSON transcript frames |

## WebSocket protocol

**Client → Server:** Binary frames. Each frame is a 16kHz mono 16-bit PCM WAV file (44-byte RIFF header + PCM body), sent every ~2.5 seconds.

**Server → Client:** JSON text frames:
```json
{"type": "transcript", "text": "Haan mujhe React aur Python dono aate hain", "language": "hi", "is_final": true}
```

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `WHISPER_MODEL` | `small` | Model size: `tiny`, `base`, `small`, `medium` |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed origins |

## Why Gradio SDK instead of Docker?

HF Docker Spaces now require a paid plan. `gradio.Server` is a FastAPI subclass — all REST and WebSocket routes work identically. Free CPU tier provides ~16 GB RAM, enough for `faster-whisper small`.
