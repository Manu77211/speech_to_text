"""
Hinglish Speech-to-Text Microservice
gradio.Server (FastAPI subclass) + faster-whisper

Deployed as a Gradio Space (free CPU tier, ~16 GB RAM).

Endpoints:
  GET  /health            — liveness + model info
  POST /transcribe        — single file upload (WAV/MP3/WEBM), returns JSON
  WS   /ws/transcribe     — stream 16kHz mono 16-bit WAV chunks, returns JSON transcripts
"""

import os
import struct
import logging
import tempfile
import asyncio
from typing import Optional

import numpy as np
import gradio
from fastapi import UploadFile, File, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
log = logging.getLogger(__name__)

# ── Config ────────────────────────────────────────────────────────────────────
MODEL_SIZE = os.environ.get("WHISPER_MODEL", "small")
DEVICE = "cpu"
COMPUTE_TYPE = "int8"
INITIAL_PROMPT = (
    "Aaj mera interview hai for the AI engineer role, "
    "mujhe Python aur React aata hai. "
    "Main Hinglish mein baat karta hoon."
)

_raw_origins = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:3000,http://localhost:3001",
)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

# ── Load model at startup (module level so Gradio Space picks it up) ──────────
log.info("Loading faster-whisper model '%s' (device=%s, compute=%s)…",
         MODEL_SIZE, DEVICE, COMPUTE_TYPE)
model: WhisperModel = WhisperModel(MODEL_SIZE, device=DEVICE, compute_type=COMPUTE_TYPE)
log.info("Model loaded ✓")

# ── App (gradio.Server is a FastAPI subclass) ─────────────────────────────────
app = gradio.Server()

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Helpers ───────────────────────────────────────────────────────────────────
def pcm16_to_float32(data: bytes) -> np.ndarray:
    """Convert raw 16-bit signed PCM bytes to float32 in [-1, 1]."""
    samples = np.frombuffer(data, dtype=np.int16).astype(np.float32)
    return samples / 32768.0


def wav_bytes_to_float32(data: bytes) -> np.ndarray:
    """
    Accept either:
      - A full 44-byte WAV file (with RIFF header) → strip header, decode PCM
      - Raw 16-bit PCM bytes (no header) → decode directly
    Returns float32 numpy array normalised to [-1, 1].
    """
    if data[:4] == b"RIFF":
        pcm = data[44:]
    else:
        pcm = data
    return pcm16_to_float32(pcm)


def transcribe_audio(audio: np.ndarray) -> dict:
    """Run faster-whisper inference and return a result dict."""
    segments, info = model.transcribe(
        audio,
        language=None,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 300},
        initial_prompt=INITIAL_PROMPT,
        beam_size=3,
        best_of=3,
        temperature=0.0,
        condition_on_previous_text=True,
        without_timestamps=True,
    )
    text = " ".join(seg.text.strip() for seg in segments).strip()
    return {
        "text": text,
        "language": info.language,
        "duration": round(len(audio) / 16000, 2),
    }


# ── Routes ────────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": MODEL_SIZE,
        "compute_type": COMPUTE_TYPE,
        "device": DEVICE,
    }


@app.post("/transcribe")
async def transcribe_file(file: UploadFile = File(...)):
    """
    Single-file transcription endpoint.
    Accepts WAV, MP3, WEBM, etc.
    """
    suffix = os.path.splitext(file.filename or "audio.wav")[1] or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        segments, info = model.transcribe(
            tmp_path,
            language=None,
            vad_filter=True,
            initial_prompt=INITIAL_PROMPT,
            beam_size=3,
            temperature=0.0,
        )
        text = " ".join(seg.text.strip() for seg in segments).strip()
        return {"text": text, "language": info.language, "duration": info.duration}
    finally:
        os.unlink(tmp_path)


@app.websocket("/ws/transcribe")
async def ws_transcribe(websocket: WebSocket):
    """
    WebSocket endpoint for real-time streaming transcription.

    Protocol:
      Client → Server : binary frames — 16kHz mono 16-bit WAV chunks every ~2.5s
      Server → Client : JSON text frames:
        {"type": "transcript", "text": "...", "language": "hi", "is_final": true}
        {"type": "error", "message": "..."}
        {"type": "ping"}
    """
    await websocket.accept()
    log.info("WS client connected: %s", websocket.client)

    async def ping_loop():
        while True:
            await asyncio.sleep(15)
            try:
                await websocket.send_json({"type": "ping"})
            except Exception:
                break

    ping_task = asyncio.create_task(ping_loop())

    try:
        while True:
            message = await websocket.receive()

            if "bytes" not in message or message["bytes"] is None:
                continue

            raw: bytes = message["bytes"]

            if len(raw) < 100:
                continue

            try:
                audio = wav_bytes_to_float32(raw)
                result = await asyncio.get_event_loop().run_in_executor(
                    None, transcribe_audio, audio
                )

                if result["text"]:
                    await websocket.send_json({
                        "type": "transcript",
                        "text": result["text"],
                        "language": result["language"],
                        "is_final": True,
                    })

            except Exception as exc:
                log.exception("Transcription error: %s", exc)
                await websocket.send_json({
                    "type": "error",
                    "message": str(exc),
                })

    except WebSocketDisconnect:
        log.info("WS client disconnected.")
    except Exception as exc:
        log.exception("WS error: %s", exc)
    finally:
        ping_task.cancel()


# ── Launch (required by Gradio Spaces) ───────────────────────────────────────
app.launch()
