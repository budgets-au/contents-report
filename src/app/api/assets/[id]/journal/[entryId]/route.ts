import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";

export async function PATCH(req: Request, { params }: { params: { id: string; entryId: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`patch-journal:${resolved.callerId}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const entry = await prisma.assetJournal.findUnique({
    where: { id: params.entryId },
    select: { userId: true, assetId: true },
  });

  if (!entry || entry.userId !== resolved.userId || entry.assetId !== params.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: { content?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  const { content } = body;
  if (!content?.trim()) return NextResponse.json({ error: "Content required." }, { status: 400 });
  if (content.length > 5000) return NextResponse.json({ error: "Entry too long (max 5000 characters)." }, { status: 400 });

  try {
    const updated = await prisma.assetJournal.update({
      where: { id: params.entryId },
      data: { content: content.trim() },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update note." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string; entryId: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-journal:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const entry = await prisma.assetJournal.findUnique({
    where: { id: params.entryId },
    select: { userId: true, assetId: true },
  });

  if (!entry || entry.userId !== resolved.userId || entry.assetId !== params.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    await prisma.assetJournal.delete({ where: { id: params.entryId } });
    return new Response(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "Failed to delete note." }, { status: 500 });
  }
}
