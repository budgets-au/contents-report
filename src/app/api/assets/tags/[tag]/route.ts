import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { rateLimit } from "@/lib/rate-limit";
import { parseTags, serializeTags } from "@/lib/asset-validators";

// PATCH — rename a tag across all user's assets
export async function PATCH(req: Request, { params }: { params: { tag: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`patch-tag:${session.user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const oldTag = decodeURIComponent(params.tag);
  const body = await req.json();
  const newTag = typeof body.name === "string" ? body.name.trim().toLowerCase().slice(0, 50) : "";

  if (!newTag) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  if (newTag === oldTag) return NextResponse.json({ ok: true });

  // Update all assets that contain this tag (JSON string arrays on SQLite)
  const assets = await prisma.asset.findMany({
    where: { userId: session.user.id, tags: { contains: `"${oldTag}"` } },
    select: { id: true, tags: true },
  });
  for (const a of assets) {
    const next = parseTags(a.tags).map((t) => (t === oldTag ? newTag : t));
    await prisma.asset.update({ where: { id: a.id }, data: { tags: serializeTags(next) } });
  }

  revalidateTag(userAssetsTag(session.user.id));
  return NextResponse.json({ ok: true });
}

// DELETE — remove a tag from all user's assets
export async function DELETE(req: Request, { params }: { params: { tag: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-tag:${session.user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const tag = decodeURIComponent(params.tag);

  const assets = await prisma.asset.findMany({
    where: { userId: session.user.id, tags: { contains: `"${tag}"` } },
    select: { id: true, tags: true },
  });
  for (const a of assets) {
    const next = parseTags(a.tags).filter((t) => t !== tag);
    await prisma.asset.update({ where: { id: a.id }, data: { tags: serializeTags(next) } });
  }

  revalidateTag(userAssetsTag(session.user.id));
  return NextResponse.json({ ok: true });
}
