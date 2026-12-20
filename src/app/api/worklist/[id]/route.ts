import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteUploadedFile } from "@/lib/upload";
import { rateLimit } from "@/lib/rate-limit";

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-worklist:${session.user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const photo = await prisma.worklistPhoto.findUnique({ where: { id: params.id } });
  if (!photo || photo.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.worklistPhoto.delete({ where: { id: params.id } });
  try { await deleteUploadedFile(photo.url); } catch (err) { console.error("blob delete failed (worklist)", photo.url, err); }

  return new Response(null, { status: 204 });
}
