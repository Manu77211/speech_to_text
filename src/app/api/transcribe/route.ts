import { NextRequest, NextResponse } from "next/server";

async function transliterateDevanagariToHinglish(
  text: string,
  groqKey: string
): Promise<string> {
  // Only transliterate if Devanagari script is present
  if (!/[\u0900-\u097F]/.test(text)) return text;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        temperature: 0,
        max_tokens: 256,
        messages: [
          {
            role: "system",
            content:
              "You are a strict Hindi-to-Hinglish transliterator. Convert any Devanagari Hindi words into natural Romanized Hinglish (Latin letters) while keeping all English words unchanged. NEVER translate Hindi into English—preserve the exact Hindi words in Latin script (example: 'मुझे Python आता है' -> 'Mujhe Python aata hai'). Output ONLY the converted text with no quotes or explanation.",
          },
          { role: "user", content: text },
        ],
      }),
    });
    if (!res.ok) return text;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const out = data.choices?.[0]?.message?.content?.trim();
    return out || text;
  } catch {
    return text;
  }
}

export async function GET() {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const hfToken = process.env.HF_TOKEN?.trim();
  const selfHostedUrl = process.env.WHISPER_SERVICE_URL?.trim();

  const provider = groqKey
    ? "groq-whisper"
    : hfToken
      ? "hf-inference"
      : selfHostedUrl
        ? "self-hosted-whisper"
        : null;

  return NextResponse.json({
    ok: Boolean(provider),
    provider,
  });
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const language = (formData.get("language") as string) || "hi-en";
    const contextPrompt = ((formData.get("prompt") as string) || "").trim();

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
      upstreamForm.append("model", "whisper-large-v3");
      upstreamForm.append("response_format", "verbose_json");
      upstreamForm.append("temperature", "0");
      if (language === "hi-IN") {
        upstreamForm.append("language", "hi");
      }
      if (contextPrompt) {
        upstreamForm.append("prompt", contextPrompt.slice(-120));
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

      const data = (await res.json()) as {
        text?: string;
        segments?: { text?: string; no_speech_prob?: number; avg_logprob?: number }[];
      };

      // Filter out segments where Whisper is confident there was no speech
      let text = (data.text ?? "").trim();
      if (Array.isArray(data.segments) && data.segments.length > 0) {
        const validSegments = data.segments.filter(
          (seg) => (seg.no_speech_prob ?? 0) < 0.7 && (seg.avg_logprob ?? 0) > -1.0
        );
        text = validSegments
          .map((s) => (s.text ?? "").trim())
          .filter(Boolean)
          .join(" ")
          .trim();
      }

      if (language !== "hi-IN" && text) {
        text = await transliterateDevanagariToHinglish(text, groqKey);
      }

      return NextResponse.json({
        text,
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
