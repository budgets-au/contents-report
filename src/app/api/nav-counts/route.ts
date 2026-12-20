import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assetWhereForUser } from "@/lib/property-access";

export const dynamic = "force-dynamic";

/** Badge counts for the sidebar: items the caller can see, and their photos waiting on the worklist. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [items, worklist] = await Promise.all([
    prisma.asset.count({ where: await assetWhereForUser(userId) }),
    prisma.worklistPhoto.count({ where: { userId } }),
  ]);
  return NextResponse.json({ items, worklist }, { headers: { "Cache-Control": "no-store" } });
}
