import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { name, description } = await req.json();
  const trimmedName = typeof name === "string" ? name.trim() : undefined;
  if (trimmedName !== undefined && !trimmedName) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmedName && trimmedName.length > 100) return NextResponse.json({ error: "Name too long." }, { status: 400 });

  try {
    const updated = await prisma.locationTemplate.update({
      where: { id: params.id },
      data: {
        ...(trimmedName !== undefined && { name: trimmedName }),
        ...(description !== undefined && { description: description?.trim() || null }),
      },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Not found or name conflict." }, { status: 404 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    await prisma.locationTemplate.delete({ where: { id: params.id } });
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return new Response(null, { status: 204 });
}
