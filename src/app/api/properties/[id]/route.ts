import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { isPropertyType } from "@/lib/property-types";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";

async function getProperty(id: string, userId: string) {
  const p = await prisma.property.findUnique({ where: { id }, include: { _count: { select: { assets: true } } } });
  if (!p || p.userId !== userId) return null;
  return p;
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`patch-property:${resolved.userId}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const property = await getProperty(params.id, resolved.userId);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { name, address, isDefault, type } = await req.json();
  if (name !== undefined && !name?.trim()) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  if (address && address.length > 500) return NextResponse.json({ error: "Address too long." }, { status: 400 });
  if (type !== undefined && type !== null && !isPropertyType(type)) return NextResponse.json({ error: "Invalid location type." }, { status: 400 });
  if (isDefault) {
    await prisma.property.updateMany({ where: { userId: resolved.userId }, data: { isDefault: false } });
  }
  const updated = await prisma.property.update({
    where: { id: params.id },
    data: {
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(address !== undefined ? { address: address?.trim() ?? null } : {}),
      ...(isDefault !== undefined ? { isDefault: Boolean(isDefault) } : {}),
      ...(type !== undefined ? { type: type ?? null } : {}),
    },
  });
  // Cached property lists: the owner's, and those of accounts it's shared with (names).
  revalidateTag(userAssetsTag(resolved.userId));
  const sharees = await prisma.propertyShare.findMany({ where: { propertyId: params.id }, select: { userId: true } });
  for (const s of sharees) revalidateTag(userAssetsTag(s.userId));
  return NextResponse.json(updated);
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-property:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const property = await getProperty(params.id, resolved.userId);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (property._count.assets > 0) {
    return NextResponse.json({ error: `This location still has ${property._count.assets} item${property._count.assets === 1 ? "" : "s"}. Move or delete them first.` }, { status: 400 });
  }
  const owned = await prisma.property.count({ where: { userId: resolved.userId } });
  if (owned <= 1) return NextResponse.json({ error: "You need at least one location." }, { status: 400 });
  await prisma.property.delete({ where: { id: params.id } });
  revalidateTag(userAssetsTag(resolved.userId));
  return NextResponse.json({ message: "Deleted." });
}
