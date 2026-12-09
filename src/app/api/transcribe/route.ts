import { NextRequest, NextResponse } from "next/server";

const HINGLISH_PROMPT =
  "Aaj mera interview hai for the AI engineer role, mujhe Python aur React aata hai. Main Hinglish mein baat karta hoon.";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const language = (formData.get("language") as string) || "hi-en";

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: "Missing audio file in form data" },
        { status: 400 }
      );
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const hfToken = process.env.HF_TOKEN?.trim();
    const selfHostedUrl = process.env.WHISPER_SERVICE_URL?.trim();

    // 1. Groq Whisper (free tier, fastest ~200ms, open-source whisper-large-v3-turbo)
    if (groqKey) {
      const upstreamForm = new FormData();
      upstreamForm.append("file", file, "chunk.wav");
      upstreamForm.append("model", "whisper-large-v3-turbo");
      upstreamForm.append("response_format", "json");
      upstreamForm.append("prompt", HINGLISH_PROMPT);
      if (language === "en-IN") {
        upstreamForm.append("language", "en");
      }

      const res = await fetch(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${groqKey}`,
          },
          body: upstreamForm,
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json(
          { error: `Groq Whisper error (${res.status}): ${errText}` },
          { status: 502 }
        );
      }

      const data = (await res.json()) as { text?: string };
      return NextResponse.json({
        text: data.text?.trim() ?? "",
        language,
        provider: "groq-whisper",
      });
    }

    // 2. Hugging Face Serverless Inference API (free HF_TOKEN, no Pro required)
    if (hfToken) {
      const arrayBuffer = await file.arrayBuffer();
      const modelId =
        process.env.HF_WHISPER_MODEL?.trim() || "openai/whisper-large-v3-turbo";

      const res = await fetch(
        `https://router.huggingface.co/hf-inference/models/${modelId}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${hfToken}`,
            "Content-Type": "audio/wav",
          },
          body: arrayBuffer,
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json(
          { error: `Hugging Face Inference error (${res.status}): ${errText}` },
          { status: res.status === 503 ? 503 : 502 }
        );
      }

      const data = (await res.json()) as { text?: string };
      return NextResponse.json({
        text: data.text?.trim() ?? "",
        language,
        provider: "hf-inference",
      });
    }

    // 3. Optional self-hosted FastAPI faster-whisper service
    if (selfHostedUrl) {
      const upstreamForm = new FormData();
      upstreamForm.append("file", file, "chunk.wav");

      const res = await fetch(`${selfHostedUrl.replace(/\/$/, "")}/transcribe`, {
        method: "POST",
        body: upstreamForm,
      });

      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json(
          { error: `Self-hosted Whisper error (${res.status}): ${errText}` },
          { status: 502 }
        );
      }

      const data = (await res.json()) as { text?: string; language?: string };
      return NextResponse.json({
        text: data.text?.trim() ?? "",
        language: data.language ?? language,
        provider: "self-hosted-whisper",
      });
    }

    return NextResponse.json(
      {
        error:
          "No Whisper provider configured. Add HF_TOKEN (free Hugging Face token) or GROQ_API_KEY to your .env / Vercel Environment Variables, or use Browser Speech mode.",
      },
      { status: 503 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcription failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
