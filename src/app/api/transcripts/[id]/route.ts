import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.transcript.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.transcript.update({
    where: { id },
    data: {
      ...(body.title !== undefined && { title: body.title }),
      ...(body.text !== undefined && { text: body.text }),
      ...(body.language !== undefined && { language: body.language }),
    },
  });

  return Response.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const existing = await prisma.transcript.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.transcript.delete({ where: { id } });
  return Response.json({ deleted: true, id });
}
