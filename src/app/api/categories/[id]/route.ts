import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";

async function getOwned(id: string, userId: string) {
  const category = await prisma.userCategory.findUnique({ where: { id } });
  if (!category || category.userId !== userId) return null;
  return category;
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`patch-category:${resolved.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const category = await getOwned(params.id, resolved.userId);
  if (!category) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const { name, icon } = await req.json();
  const trimmedName = typeof name === "string" ? name.trim() : "";
  const trimmedIcon = typeof icon === "string" ? icon.trim() : "";

  if (!trimmedName) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmedName.length > 50) return NextResponse.json({ error: "Name too long (max 50 characters)." }, { status: 400 });
  if (trimmedIcon.length > 10) return NextResponse.json({ error: "Invalid icon." }, { status: 400 });

  try {
    const updated = await prisma.userCategory.update({
      where: { id: params.id },
      data: { name: trimmedName, icon: trimmedIcon || "📦" },
      select: { id: true, name: true, icon: true, isSystem: true },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "A category with that name already exists." }, { status: 409 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-category:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const category = await getOwned(params.id, resolved.userId);
  if (!category) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await prisma.userCategory.delete({ where: { id: params.id } });
  return new Response(null, { status: 204 });
}
