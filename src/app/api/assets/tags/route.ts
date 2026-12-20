import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseTags } from "@/lib/asset-validators";

// GET /api/assets/tags — returns all unique tags for this user, sorted
// ?counts=1 — returns [{ tag, count }] instead of string[]
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const withCounts = searchParams.get("counts") === "1";

  // Tags are JSON-encoded string arrays on SQLite — aggregate in-app.
  const assets = await prisma.asset.findMany({
    where: { userId: session.user.id },
    select: { tags: true },
  });
  const counts = new Map<string, number>();
  for (const a of assets) {
    for (const tag of parseTags(a.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }

  if (withCounts) {
    const rows = Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => a.tag.localeCompare(b.tag));
    return NextResponse.json(rows);
  }

  return NextResponse.json(Array.from(counts.keys()).sort((a, b) => a.localeCompare(b)));
}
