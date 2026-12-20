import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const template = await prisma.locationTemplate.findUnique({
    where: { id: params.id },
    select: { id: true },
  });
  if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });

  const { name } = await req.json();
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed) return NextResponse.json({ error: "Name required." }, { status: 400 });
  if (trimmed.length > 100) return NextResponse.json({ error: "Name too long." }, { status: 400 });

  const maxOrder = await prisma.locationTemplateItem.aggregate({
    where: { templateId: params.id },
    _max: { sortOrder: true },
  });
  const sortOrder = (maxOrder._max.sortOrder ?? -1) + 1;

  const item = await prisma.locationTemplateItem.create({
    data: { templateId: params.id, name: trimmed, sortOrder },
  });
  return NextResponse.json(item, { status: 201 });
}
