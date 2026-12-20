import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { deleteUploadedFile } from "@/lib/upload";
import { resolveSession } from "@/lib/share-context";
import { writeAuditLog } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { parseTags, serializeTags } from "@/lib/asset-validators";

const MAX_BATCH = 200;

export async function PATCH(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`patch-batch:${resolved.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await req.json();
  const { ids, location } = body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "ids array required." }, { status: 400 });
  }
  if (ids.length > MAX_BATCH) {
    return NextResponse.json({ error: `Max ${MAX_BATCH} items per batch.` }, { status: 400 });
  }
  if (!ids.every((id: unknown) => typeof id === "string" && id.length <= 36)) {
    return NextResponse.json({ error: "Invalid ids." }, { status: 400 });
  }

  const locationProvided = typeof location === "string";
  const trimmedLocation = locationProvided ? location.trim().slice(0, 200) : null;
  const trimmedTag = typeof body.addTag === "string" ? body.addTag.trim().toLowerCase().slice(0, 50) : null;
  const trimmedCategory = typeof body.category === "string" ? body.category.trim().slice(0, 100) : null;
  // propertyId: null means clear, undefined means not provided, string means set
  const propertyId: string | null | undefined = body.propertyId === null ? null : (typeof body.propertyId === "string" ? body.propertyId : undefined);

  if (!locationProvided && !trimmedTag && !trimmedCategory && propertyId === undefined) {
    return NextResponse.json({ error: "location, addTag, category, or propertyId required." }, { status: 400 });
  }

  let updated = 0;

  if (locationProvided) {
    const result = await prisma.asset.updateMany({
      where: { id: { in: ids }, userId: resolved.userId },
      data: { location: trimmedLocation || null },
    });
    updated = result.count;
  }

  if (trimmedCategory) {
    const result = await prisma.asset.updateMany({
      where: { id: { in: ids }, userId: resolved.userId },
      data: { category: trimmedCategory },
    });
    updated = result.count;
  }

  if (propertyId !== undefined) {
    // Validate the property belongs to this account (null = clearing, which is always valid)
    if (propertyId !== null) {
      const prop = await prisma.property.findFirst({ where: { id: propertyId, userId: resolved.userId } });
      if (!prop) return NextResponse.json({ error: "Location not found." }, { status: 400 });
    }
    // Clear location on any asset whose current location doesn't exist on the destination property
    if (propertyId) {
      const destLocations = await prisma.propertyLocation.findMany({
        where: { propertyId },
        select: { name: true },
      });
      const destLocationNames = destLocations.map((l) => l.name);
      await prisma.asset.updateMany({
        where: {
          id: { in: ids },
          userId: resolved.userId,
          ...(destLocationNames.length > 0
            ? { location: { not: null, notIn: destLocationNames } }
            : { location: { not: null } }),
        },
        data: { propertyId, location: null },
      });
      // Update remaining assets (no location or matching location)
      await prisma.asset.updateMany({
        where: { id: { in: ids }, userId: resolved.userId },
        data: { propertyId },
      });
    } else {
      // Moving to no property — clear all locations
      await prisma.asset.updateMany({
        where: { id: { in: ids }, userId: resolved.userId },
        data: { propertyId: null, location: null },
      });
    }
    const result = await prisma.asset.findMany({
      where: { id: { in: ids }, userId: resolved.userId },
      select: { id: true },
    });
    updated = result.length;
  }

  if (trimmedTag) {
    // Append tag only if not already present. Tags are JSON string arrays on
    // SQLite, so read-modify-write each matching asset in-app.
    const assets = await prisma.asset.findMany({
      where: { id: { in: ids }, userId: resolved.userId },
      select: { id: true, tags: true },
    });
    let count = 0;
    for (const a of assets) {
      const arr = parseTags(a.tags);
      if (!arr.includes(trimmedTag)) {
        await prisma.asset.update({ where: { id: a.id }, data: { tags: serializeTags([...arr, trimmedTag]) } });
        count++;
      }
    }
    updated = count;
  }

  revalidateTag(userAssetsTag(resolved.userId));
  await writeAuditLog({ accountId: resolved.userId, actorId: resolved.callerId, action: "asset.batch_updated", meta: { count: updated } });
  return NextResponse.json({ updated });
}

export async function DELETE(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-batch:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { ids } = await req.json();

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "ids array required." }, { status: 400 });
  }
  if (ids.length > MAX_BATCH) {
    return NextResponse.json({ error: `Max ${MAX_BATCH} items per batch.` }, { status: 400 });
  }
  if (!ids.every((id: unknown) => typeof id === "string" && id.length <= 36)) {
    return NextResponse.json({ error: "Invalid ids." }, { status: 400 });
  }

  // Collect file URLs before deleting — DB cascade removes AssetImage/AssetDocument records
  const assets = await prisma.asset.findMany({
    where: { id: { in: ids }, userId: resolved.userId },
    include: { images: { select: { url: true } }, documents: { select: { url: true } } },
  });

  // Delete DB records first (atomic). If this fails, no blobs are touched.
  const result = await prisma.asset.deleteMany({
    where: { id: { in: ids }, userId: resolved.userId },
  });

  // Best-effort blob cleanup after DB is clean. Orphaned files are acceptable; orphaned DB records are not.
  await Promise.allSettled(
    assets.flatMap((asset) => [
      ...asset.images.map((img) => deleteUploadedFile(img.url).catch((err) => console.error("blob delete failed (image)", img.url, err))),
      ...asset.documents.map((doc) => deleteUploadedFile(doc.url).catch((err) => console.error("blob delete failed (document)", doc.url, err))),
    ])
  );

  revalidateTag(userAssetsTag(resolved.userId));
  await writeAuditLog({ accountId: resolved.userId, actorId: resolved.callerId, action: "asset.batch_deleted", meta: { count: result.count } });
  return NextResponse.json({ deleted: result.count });
}
