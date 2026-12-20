import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { canWriteAsset } from "@/lib/property-access";

// Converts worklist photos into AssetImage records for a saved asset,
// then removes the worklist entries (files are kept — now owned by the asset).
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`worklist-attach:${session.user.id}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await req.json() as { assetId: string; photoIds: string[]; primaryPhotoId?: string | null };
  const { assetId, photoIds } = body;
  // The editor says which photo is the cover: a worklist photo id, or null when
  // the cover is another photo (existing or uploaded alongside). Without it,
  // fall back to "first photo, if the item has none yet".
  const coverGiven = Object.prototype.hasOwnProperty.call(body, "primaryPhotoId");
  const primaryPhotoId = typeof body.primaryPhotoId === "string" ? body.primaryPhotoId : null;

  if (!assetId || !Array.isArray(photoIds) || photoIds.length === 0) {
    return NextResponse.json({ error: "assetId and photoIds are required." }, { status: 400 });
  }

  if (photoIds.length > 50) {
    return NextResponse.json({ error: "Maximum 50 photos per request." }, { status: 400 });
  }

  // Owner, or an account editing an item in a property shared with EDIT.
  const asset = await prisma.asset.findUnique({ where: { id: assetId }, select: { userId: true, propertyId: true } });
  if (!asset || !(await canWriteAsset(asset, session.user.id))) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  // Fetch the worklist photos (must belong to the caller — it's their worklist)
  const photos = await prisma.worklistPhoto.findMany({
    where: { id: { in: photoIds }, userId: session.user.id },
  });

  if (photos.length === 0) return NextResponse.json({ message: "Nothing to attach." });

  // Check if asset already has images (to determine isPrimary)
  const existingCount = await prisma.assetImage.count({ where: { assetId } });

  const coverId = coverGiven
    ? (photos.some((p) => p.id === primaryPhotoId) ? primaryPhotoId : null)
    : (existingCount === 0 ? photos[0].id : null);

  await prisma.$transaction([
    // A worklist photo becomes the cover: clear the old one first.
    ...(coverId ? [prisma.assetImage.updateMany({ where: { assetId, isPrimary: true }, data: { isPrimary: false } })] : []),
    // Create AssetImage records from the worklist photos
    ...photos.map((photo) =>
      prisma.assetImage.create({
        data: {
          assetId,
          filename: photo.filename,
          url: photo.url,
          isPrimary: photo.id === coverId,
        },
      })
    ),
    // Remove the worklist records (files stay on disk, now referenced by AssetImage)
    prisma.worklistPhoto.deleteMany({
      where: { id: { in: photos.map((p) => p.id) } },
    }),
  ]);

  revalidateTag(userAssetsTag(asset.userId));
  if (asset.userId !== session.user.id) revalidateTag(userAssetsTag(session.user.id));
  return NextResponse.json({ attached: photos.length });
}
