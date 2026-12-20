import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile, deleteUploadedFile, uploadErrorMessage } from "@/lib/upload";
import { rateLimit } from "@/lib/rate-limit";
import { resolveSession } from "@/lib/share-context";

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit keyed to caller, not the account being viewed
  if (!await rateLimit(`upload:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });
  }

  const formData = await req.formData();
  const assetId = formData.get("assetId") as string;
  const isPrimary = formData.get("isPrimary") === "true";
  const files = formData.getAll("files") as File[];

  if (!assetId) return NextResponse.json({ error: "assetId required" }, { status: 400 });

  // Verify the asset belongs to the account being accessed
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset || asset.userId !== resolved.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const saved = [];
  const errors: string[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const { filename, url, size } = await saveUploadedFile(file, `assets/${assetId}`);

      if (isPrimary && i === 0) {
        await prisma.assetImage.updateMany({
          where: { assetId },
          data: { isPrimary: false },
        });
      }

      const image = await prisma.assetImage.create({
        data: {
          assetId,
          filename,
          url,
          size,
          altText: asset.name,
          isPrimary: isPrimary && i === 0,
        },
      });
      saved.push(image);
    } catch (err) {
      errors.push(uploadErrorMessage(err));
    }
  }

  if (errors.length > 0 && saved.length === 0) {
    return NextResponse.json({ error: errors[0] }, { status: 500 });
  }

  return NextResponse.json({ images: saved }, { status: 201 });
}

export async function DELETE(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-upload:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { imageId } = await req.json();
  if (!imageId) return NextResponse.json({ error: "imageId required" }, { status: 400 });

  const image = await prisma.assetImage.findUnique({
    where: { id: imageId },
    include: { asset: true },
  });

  if (!image || image.asset.userId !== resolved.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await deleteUploadedFile(image.url);
  await prisma.assetImage.delete({ where: { id: imageId } });

  return NextResponse.json({ message: "Image deleted." });
}
