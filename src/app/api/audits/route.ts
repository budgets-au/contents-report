import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";
import { canEditProperty } from "@/lib/property-access";
import { revalidateTag } from "next/cache";
import { userAuditsTag } from "@/lib/cache";

export const dynamic = "force-dynamic";

// Start (or resume) a room audit. Body: { propertyId, location }.
export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`audit-start:${resolved.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { propertyId, location } = await req.json().catch(() => ({}));
  if (typeof propertyId !== "string" || typeof location !== "string" || !location.trim()) {
    return NextResponse.json({ error: "A location and room are required." }, { status: 400 });
  }
  const room = location.trim();
  if (room.length > 200) return NextResponse.json({ error: "Room name too long." }, { status: 400 });

  if (!await canEditProperty(propertyId, resolved.userId)) {
    return NextResponse.json({ error: "You don't have edit access to this location." }, { status: 403 });
  }
  const property = await prisma.property.findUnique({ where: { id: propertyId }, select: { userId: true } });
  if (!property) return NextResponse.json({ error: "Location not found." }, { status: 404 });

  // Resume an existing in-progress audit for this room by this user, if any.
  const existing = await prisma.roomAudit.findFirst({
    where: { propertyId, location: room, performedById: resolved.callerId, status: "IN_PROGRESS" },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ id: existing.id, resumed: true }, { status: 200 });

  // Freeze the expected set: one item per current asset in the room.
  const assetsInRoom = await prisma.asset.findMany({
    where: { propertyId, location: room },
    select: { id: true },
  });

  const audit = await prisma.roomAudit.create({
    data: {
      propertyId,
      location: room,
      accountId: property.userId,
      performedById: resolved.callerId,
      status: "IN_PROGRESS",
      items: {
        create: assetsInRoom.map((a) => ({ assetId: a.id, checked: false })),
      },
    },
    select: { id: true },
  });

  revalidateTag(userAuditsTag(property.userId));
  return NextResponse.json({ id: audit.id }, { status: 201 });
}
