import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";

export async function GET() {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const templates = await prisma.locationTemplate.findMany({
    orderBy: { sortOrder: "asc" },
    select: {
      id: true, name: true, description: true,
      items: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true } },
    },
  });
  return NextResponse.json(templates);
}
