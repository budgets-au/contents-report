import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";

// Only a property's OWNER may view/manage its shares.
async function requireOwner(propertyId: string, userId: string) {
  const property = await prisma.property.findUnique({ where: { id: propertyId }, select: { userId: true } });
  return property && property.userId === userId ? property : null;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await requireOwner(params.id, resolved.userId)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const shares = await prisma.propertyShare.findMany({
    where: { propertyId: params.id },
    select: { id: true, role: true, user: { select: { id: true, username: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(shares.map((s) => ({ id: s.id, role: s.role, userId: s.user.id, username: s.user.username, name: s.user.name })));
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`share:${resolved.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  if (!await requireOwner(params.id, resolved.userId)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { userId: targetUserId, role } = await req.json().catch(() => ({}));
  if (typeof targetUserId !== "string" || !targetUserId) {
    return NextResponse.json({ error: "Select an account to share with." }, { status: 400 });
  }
  const normRole = role === "EDIT" ? "EDIT" : "VIEW";
  const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
  if (!target) {
    return NextResponse.json({ error: "No such account." }, { status: 404 });
  }
  if (target.id === resolved.userId) {
    return NextResponse.json({ error: "You already own this location." }, { status: 400 });
  }

  await prisma.propertyShare.upsert({
    where: { propertyId_userId: { propertyId: params.id, userId: target.id } },
    create: { propertyId: params.id, userId: target.id, role: normRole },
    update: { role: normRole },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`unshare:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  if (!await requireOwner(params.id, resolved.userId)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const userId = new URL(req.url).searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  await prisma.propertyShare.deleteMany({ where: { propertyId: params.id, userId } });
  return NextResponse.json({ ok: true });
}
