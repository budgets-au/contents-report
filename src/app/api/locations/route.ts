import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { canViewProperty } from "@/lib/property-access";

export async function GET(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const propertyId = new URL(req.url).searchParams.get("propertyId");
  if (!propertyId) return NextResponse.json([]);

  // Owner, or an account the property is shared with (sharees pick rooms too).
  if (!(await canViewProperty(propertyId, resolved.userId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const locations = await prisma.propertyLocation.findMany({
    where: { propertyId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return NextResponse.json(locations);
}
