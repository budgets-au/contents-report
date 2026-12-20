import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { saveReceiptFile, deleteUploadedFile, uploadErrorMessage } from "@/lib/upload";
import { rateLimit } from "@/lib/rate-limit";
import { resolveSession } from "@/lib/share-context";

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit: 60 receipt uploads per user per hour
  if (!await rateLimit(`receipts:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });
  }
  const formData = await req.formData();
  const assetId = formData.get("assetId");
  const typeRaw = formData.get("type");
  const file = formData.get("file");
  if (typeof assetId !== "string" || !assetId) return NextResponse.json({ error: "assetId is required." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "file is required." }, { status: 400 });
  const DOC_TYPES = ["receipt", "invoice", "warranty", "manual"];
  const type = typeof typeRaw === "string" && typeRaw ? typeRaw : "receipt";
  if (!DOC_TYPES.includes(type)) return NextResponse.json({ error: "Invalid document type." }, { status: 400 });
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset || asset.userId !== resolved.userId) return NextResponse.json({ error: "Item not found." }, { status: 404 });
  try {
    const { filename, url, size, mimeType } = await saveReceiptFile(file, `receipts/${assetId}`);
    const doc = await prisma.assetDocument.create({
      data: { assetId, type, filename, url, mimeType, size },
    });
    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: uploadErrorMessage(err) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`receipts:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const { documentId } = await req.json();
  if (!documentId) return NextResponse.json({ error: "documentId required." }, { status: 400 });
  const doc = await prisma.assetDocument.findUnique({ where: { id: documentId }, include: { asset: true } });
  if (!doc || doc.asset.userId !== resolved.userId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await deleteUploadedFile(doc.url);
  await prisma.assetDocument.delete({ where: { id: documentId } });
  return NextResponse.json({ message: "Deleted." });
}
