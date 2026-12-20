import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";
import { isPropertyType } from "@/lib/property-types";

const MAX_LOCATIONS = 50;
const MAX_LOCATION_LENGTH = 100;

export async function GET() {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [owned, shares] = await Promise.all([
    prisma.property.findMany({
      where: { userId: resolved.userId },
      include: { _count: { select: { assets: true } } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
    prisma.propertyShare.findMany({
      where: { userId: resolved.userId },
      // Explicit fields — don't expose the owner's internal user id to sharees.
      select: {
        role: true,
        property: {
          select: {
            id: true, name: true, address: true, isDefault: true, createdAt: true, updatedAt: true,
            _count: { select: { assets: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const result = [
    ...owned.map((p) => ({ ...p, role: "OWNER" as const })),
    ...shares.map((s) => ({ ...s.property, role: s.role })),
  ];
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`create-property:${resolved.userId}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { name, address, templateId, isDefault, type, locations, fromOnboarding } = await req.json();
  if (typeof name !== "string" || !name.trim()) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  if (name.length > 100) return NextResponse.json({ error: "Name too long." }, { status: 400 });
  if (address != null && (typeof address !== "string" || address.length > 500)) return NextResponse.json({ error: "Address too long." }, { status: 400 });
  if (type != null && !isPropertyType(type)) return NextResponse.json({ error: "Invalid location type." }, { status: 400 });

  // Optional initial rooms (onboarding): trimmed, non-empty, de-duplicated
  // case-insensitively (names are unique per property).
  const roomNames: string[] = [];
  if (locations != null) {
    if (!Array.isArray(locations)) return NextResponse.json({ error: "Rooms must be a list." }, { status: 400 });
    if (locations.length > MAX_LOCATIONS) return NextResponse.json({ error: `Up to ${MAX_LOCATIONS} rooms.` }, { status: 400 });
    const seen = new Set<string>();
    for (const raw of locations) {
      if (typeof raw !== "string") return NextResponse.json({ error: "Invalid room name." }, { status: 400 });
      const room = raw.trim();
      if (!room) continue;
      if (room.length > MAX_LOCATION_LENGTH) return NextResponse.json({ error: `Room names can be up to ${MAX_LOCATION_LENGTH} characters.` }, { status: 400 });
      const key = room.toLowerCase();
      if (!seen.has(key)) { seen.add(key); roomNames.push(room); }
    }
  }

  // If marking as default, clear all others first
  if (isDefault) {
    await prisma.property.updateMany({ where: { userId: resolved.userId }, data: { isDefault: false } });
  }

  const property = await prisma.$transaction(async (tx) => {
    // First sign-in seeds an empty "Home" placeholder (src/lib/auth.ts). The
    // property named during onboarding replaces it, so the user doesn't end up
    // with a stray empty property — only while onboarding is unfinished and the
    // placeholder is still untouched.
    if (fromOnboarding === true) {
      const user = await tx.user.findUnique({ where: { id: resolved.userId }, select: { onboardingComplete: true } });
      if (user && !user.onboardingComplete) {
        const owned = await tx.property.findMany({
          where: { userId: resolved.userId },
          select: {
            id: true,
            _count: { select: { assets: true, locations: true, shares: true, worklist: true, roomAudits: true } },
          },
        });
        const c = owned[0]?._count;
        if (owned.length === 1 && c && c.assets + c.locations + c.shares + c.worklist + c.roomAudits === 0) {
          await tx.property.delete({ where: { id: owned[0].id } });
        }
      }
    }
    const created = await tx.property.create({
      data: {
        userId: resolved.userId,
        name: name.trim(),
        address: address?.trim() || null,
        type: type ?? null,
        isDefault: Boolean(isDefault),
      },
    });
    if (roomNames.length > 0) {
      await tx.propertyLocation.createMany({
        data: roomNames.map((room) => ({ propertyId: created.id, name: room })),
      });
    }
    return created;
  });

  // Seed locations from template if provided
  if (templateId && typeof templateId === "string") {
    const template = await prisma.locationTemplate.findUnique({
      where: { id: templateId },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });
    if (template && template.items.length > 0) {
      await prisma.propertyLocation.createMany({
        data: template.items.map((item) => ({ propertyId: property.id, name: item.name })),
      });
    }
  }

  // The item list caches the property list (and room count) per user: without
  // this, a property created right after a workspace switch / onboarding stays
  // invisible until the cache expires.
  revalidateTag(userAssetsTag(resolved.userId));
  return NextResponse.json(property, { status: 201 });
}
