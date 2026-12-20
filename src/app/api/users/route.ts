import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";

export const dynamic = "force-dynamic";

// Authenticated users list (id, username, name) excluding self — used to pick a
// share recipient from a dropdown. Self-hosted team tool: accounts are not secret.
export async function GET() {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const users = await prisma.user.findMany({
    where: { id: { not: resolved.userId } },
    select: { id: true, username: true, name: true },
    orderBy: { username: "asc" },
  });
  return NextResponse.json(users);
}
