import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { rateLimit } from "@/lib/rate-limit";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string; locId: string } }
) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`patch-prop-location:${resolved.callerId}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const location = await prisma.propertyLocation.findUnique({
    where: { id: params.locId },
    select: { propertyId: true, name: true },
  });
  if (!location) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Verify property belongs to user
  const property = await prisma.property.findFirst({
    where: { id: location.propertyId, userId: resolved.userId },
    select: { id: true },
  });
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { name } = await req.json();
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmed.length > 100) return NextResponse.json({ error: "Name too long." }, { status: 400 });

  const oldName = location.name;

  try {
    const [updated] = await prisma.$transaction([
      prisma.propertyLocation.update({
        where: { id: params.locId },
        data: { name: trimmed },
        select: { id: true, name: true },
      }),
      // Cascade rename to assets in this property
      prisma.asset.updateMany({
        where: { propertyId: location.propertyId, location: oldName },
        data: { location: trimmed },
      }),
    ]);
    revalidateTag(userAssetsTag(resolved.userId));
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "A room with that name already exists." }, { status: 409 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string; locId: string } }
) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-prop-location:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const location = await prisma.propertyLocation.findUnique({
    where: { id: params.locId },
    select: { propertyId: true },
  });
  if (!location) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const property = await prisma.property.findFirst({
    where: { id: location.propertyId, userId: resolved.userId },
    select: { id: true },
  });
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.propertyLocation.delete({ where: { id: params.locId } });
  revalidateTag(userAssetsTag(resolved.userId));
  return new Response(null, { status: 204 });
}
