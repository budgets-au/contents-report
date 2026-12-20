import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile } from "@/lib/upload";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const asset = await prisma.asset.findUnique({
    where: { id: params.id },
    select: { userId: true, images: { select: { id: true }, where: { isPrimary: true } } },
  });
  if (!asset || asset.userId !== resolved.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!await rateLimit(`upload:${resolved.userId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });
  }

  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    if (!files.length) return NextResponse.json({ error: "No files provided." }, { status: 400 });
    if (files.length > 10) return NextResponse.json({ error: "Maximum 10 photos at once." }, { status: 400 });

    const hasPrimary = asset.images.length > 0;

    const created = await Promise.all(
      files.map(async (file, i) => {
        const { url, filename } = await saveUploadedFile(file, "assets");
        return prisma.assetImage.create({
          data: {
            assetId: params.id,
            filename,
            url,
            isPrimary: !hasPrimary && i === 0,
          },
        });
      })
    );

    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`patch-images:${resolved.callerId}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { imageId } = await req.json();
  const image = await prisma.assetImage.findUnique({
    where: { id: imageId },
    include: { asset: { select: { userId: true } } },
  });

  if (!image || image.asset.userId !== resolved.userId || image.assetId !== params.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Unset all, then set the chosen one
  await prisma.assetImage.updateMany({ where: { assetId: params.id }, data: { isPrimary: false } });
  await prisma.assetImage.update({ where: { id: imageId }, data: { isPrimary: true } });

  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-image:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { imageId } = await req.json();
  const image = await prisma.assetImage.findUnique({
    where: { id: imageId },
    include: { asset: { select: { userId: true } } },
  });

  if (!image || image.asset.userId !== resolved.userId || image.assetId !== params.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.assetImage.delete({ where: { id: imageId } });

  // If deleted image was primary, promote the next one
  if (image.isPrimary) {
    const next = await prisma.assetImage.findFirst({ where: { assetId: params.id } });
    if (next) await prisma.assetImage.update({ where: { id: next.id }, data: { isPrimary: true } });
  }

  return new Response(null, { status: 204 });
}
