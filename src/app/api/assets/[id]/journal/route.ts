import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";
import { canReadAsset, canWriteAsset } from "@/lib/property-access";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [asset, entries] = await Promise.all([
    prisma.asset.findUnique({ where: { id: params.id }, select: { userId: true, propertyId: true, notes: true } }),
    prisma.assetJournal.findMany({ where: { assetId: params.id }, orderBy: { createdAt: "desc" } }),
  ]);
  // Owner or anyone the item's property is shared with (VIEW or EDIT) can read notes.
  if (!asset || !(await canReadAsset(asset, resolved.userId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ entries, legacyNote: asset.notes ?? null });
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`journal-post:${resolved.userId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const asset = await prisma.asset.findUnique({ where: { id: params.id }, select: { userId: true, propertyId: true } });
  if (!asset || !(await canReadAsset(asset, resolved.userId))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Adding notes is a write: owner or EDIT share only.
  if (!(await canWriteAsset(asset, resolved.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: { content?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  const { content } = body;
  if (!content?.trim()) return NextResponse.json({ error: "Content required." }, { status: 400 });
  if (content.length > 5000) return NextResponse.json({ error: "Entry too long (max 5000 characters)." }, { status: 400 });

  try {
    const entry = await prisma.assetJournal.create({
      data: { assetId: params.id, userId: resolved.userId, content: content.trim() },
    });
    return NextResponse.json(entry, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save note." }, { status: 500 });
  }
}
