import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { getDefaultCategories } from "@/lib/defaults";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const withCounts = new URL(req.url).searchParams.get("counts") === "1";

  let categories = await prisma.userCategory.findMany({
    where: { userId: resolved.userId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    select: { id: true, name: true, icon: true, isSystem: true },
  });

  // Seed defaults only for the account owner
  if (categories.length === 0) {
    const user = await prisma.user.findUnique({ where: { id: resolved.userId }, select: { language: true } });
    const defaults = getDefaultCategories(user?.language ?? "en");
    await prisma.userCategory.createMany({
      data: defaults.map((c) => ({ userId: resolved.userId, ...c, isSystem: true })),
    });
    categories = await prisma.userCategory.findMany({
      where: { userId: resolved.userId },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      select: { id: true, name: true, icon: true, isSystem: true },
    });
  }

  if (!withCounts) return NextResponse.json(categories);

  const counts = await prisma.asset.groupBy({
    by: ["category"],
    where: { userId: resolved.userId },
    _count: { _all: true },
  });
  const countMap = Object.fromEntries(counts.map((r) => [r.category, r._count._all]));
  return NextResponse.json(categories.map((c) => ({ ...c, count: countMap[c.name] ?? 0 })));
}

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`create-category:${resolved.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { name, icon } = await req.json();
  const trimmedName = typeof name === "string" ? name.trim() : "";
  const trimmedIcon = typeof icon === "string" ? icon.trim() : "📦";

  if (!trimmedName) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmedName.length > 50) return NextResponse.json({ error: "Name too long (max 50 characters)." }, { status: 400 });
  if (trimmedIcon.length > 10) return NextResponse.json({ error: "Invalid icon." }, { status: 400 });

  try {
    const category = await prisma.userCategory.create({
      data: { userId: resolved.userId, name: trimmedName, icon: trimmedIcon || "📦", isSystem: false },
      select: { id: true, name: true, icon: true, isSystem: true },
    });
    return NextResponse.json(category, { status: 201 });
  } catch {
    return NextResponse.json({ error: "A category with that name already exists." }, { status: 409 });
  }
}
