import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`worklist-missing-get:${session.user.id}`, 120, 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20") || 20));
  const userId = session.user.id;

  if (type !== "cost" && type !== "receipts") {
    return NextResponse.json({ error: "Invalid type." }, { status: 400 });
  }

  const where = type === "cost"
    ? { userId, purchasePrice: null }
    : { userId, documents: { none: { type: "receipt" as const } } };

  const [assets, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: { images: { where: { isPrimary: true }, take: 1 } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.asset.count({ where }),
  ]);

  return NextResponse.json({ assets, total, page, limit, hasMore: page * limit < total });
}
