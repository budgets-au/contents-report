import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { resolveSession } from "@/lib/share-context";
import { serializeTags, parseTags } from "@/lib/asset-validators";

// PATCH /api/assets/[id]/tags  — replace the full tag list
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`patch-tags:${resolved.callerId}`, 300, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const asset = await prisma.asset.findUnique({ where: { id: params.id }, select: { userId: true } });
  if (!asset || asset.userId !== resolved.userId) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const raw: unknown = body.tags;

  if (!Array.isArray(raw)) return NextResponse.json({ error: "tags must be an array" }, { status: 400 });

  const updated = await prisma.asset.update({
    where: { id: params.id },
    data: { tags: serializeTags(raw) },
    select: { tags: true },
  });

  revalidateTag(userAssetsTag(resolved.userId));
  return NextResponse.json({ tags: parseTags(updated.tags) });
}
