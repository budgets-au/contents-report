import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string; itemId: string } }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const item = await prisma.locationTemplateItem.findUnique({
    where: { id: params.itemId },
    select: { templateId: true },
  });
  if (!item || item.templateId !== params.id) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const { name } = await req.json();
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmed.length > 100) return NextResponse.json({ error: "Name too long." }, { status: 400 });

  const updated = await prisma.locationTemplateItem.update({
    where: { id: params.itemId },
    data: { name: trimmed },
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string; itemId: string } }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const item = await prisma.locationTemplateItem.findUnique({
    where: { id: params.itemId },
    select: { templateId: true },
  });
  if (!item || item.templateId !== params.id) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  await prisma.locationTemplateItem.delete({ where: { id: params.itemId } });
  return new Response(null, { status: 204 });
}
