import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search") ?? "";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.max(1, parseInt(searchParams.get("limit") ?? "10", 10));

  const where = search
    ? {
        OR: [
          { title: { contains: search, mode: "insensitive" as const } },
          { text: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    prisma.transcript.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transcript.count({ where }),
  ]);

  return Response.json({
    items,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  const text: string = (body.text ?? "").trim();

  if (!text) {
    return Response.json({ error: "text is required" }, { status: 400 });
  }

  const title: string =
    (body.title ?? "").trim() || text.slice(0, 40) + (text.length > 40 ? "…" : "");

  const transcript = await prisma.transcript.create({
    data: {
      text,
      title,
      language: body.language ?? "hi-en",
      engine: body.engine ?? "whisper",
      durationSec: body.durationSec ?? 0,
    },
  });

  return Response.json(transcript, { status: 201 });
}
