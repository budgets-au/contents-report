import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const property = await prisma.property.findFirst({
    where: { id: params.id, userId: resolved.userId },
    select: { id: true },
  });
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const locations = await prisma.propertyLocation.findMany({
    where: { propertyId: params.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json(locations);
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`create-prop-location:${resolved.userId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const property = await prisma.property.findFirst({
    where: { id: params.id, userId: resolved.userId },
    select: { id: true },
  });
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { name } = await req.json();
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmed.length > 100) return NextResponse.json({ error: "Name too long (max 100 characters)." }, { status: 400 });

  try {
    const location = await prisma.propertyLocation.create({
      data: { propertyId: params.id, name: trimmed },
      select: { id: true, name: true },
    });
    revalidateTag(userAssetsTag(resolved.userId));
    return NextResponse.json(location, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Room already exists." }, { status: 409 });
  }
}
