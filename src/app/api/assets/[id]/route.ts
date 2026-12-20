import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { writeAuditLog } from "@/lib/audit";
import { diffAsset, assetSnapshot } from "@/lib/asset-diff";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Prisma } from "@prisma/client";
import { deleteUploadedFile } from "@/lib/upload";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { validateFieldLength, serializeTags, parseTags, validateAssetFields, ASSET_CONDITIONS } from "@/lib/asset-validators";
import { rateLimit } from "@/lib/rate-limit";
import { canViewProperty, canMoveAssetToProperty, canWriteAsset } from "@/lib/property-access";

const VALID_CONDITIONS = new Set<string>(ASSET_CONDITIONS);

// Readable if owned, or in a property shared with the user (view or edit).
async function getAsset(id: string, userId: string) {
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: { images: true, documents: true, property: { select: { name: true } } },
  });
  if (!asset) return null;
  if (asset.userId === userId) return asset;
  if (asset.propertyId && (await canViewProperty(asset.propertyId, userId))) return asset;
  return null;
}

// Bust the owner's asset cache, plus the caller's if they're a different (sharee) account.
function bustAssetCaches(ownerId: string, callerId: string) {
  revalidateTag(userAssetsTag(ownerId));
  if (callerId !== ownerId) revalidateTag(userAssetsTag(callerId));
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const asset = await getAsset(params.id, resolved.userId);
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ ...asset, tags: parseTags(asset.tags) });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`patch-asset:${resolved.userId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const asset = await getAsset(params.id, resolved.userId);
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canWriteAsset(asset, resolved.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await req.json();

    // Partial update — only specific quick-edit fields, no full validation required
    if (body.name === undefined && Object.keys(body).every(k => ["location", "tags", "condition", "propertyId", "category", "qrCode", "quantity"].includes(k))) {
      const data: Record<string, unknown> = {};
      if ("location" in body) {
        if (body.location && String(body.location).length > 200) return NextResponse.json({ error: "Room name too long." }, { status: 400 });
        data.location = body.location?.trim() || null;
      }
      if ("condition" in body) {
        data.condition = typeof body.condition === "string" && VALID_CONDITIONS.has(body.condition) ? body.condition : asset.condition;
      }
      if ("category" in body) {
        const cat = typeof body.category === "string" ? body.category.trim() : "";
        if (cat) data.category = cat;
      }
      if ("tags" in body) {
        data.tags = serializeTags(body.tags);
      }
      if ("qrCode" in body) {
        data.qrCode = body.qrCode === true;
      }
      if ("quantity" in body) {
        data.quantity = Math.max(1, parseInt(body.quantity) || 1);
      }
      if ("propertyId" in body) {
        if (!(await canMoveAssetToProperty(body.propertyId || null, asset.userId, resolved.userId))) {
          return NextResponse.json({ error: "Invalid location." }, { status: 400 });
        }
        const newPropertyId = body.propertyId || null;
        data.propertyId = newPropertyId;
        // If the asset has a location and is moving to a different property,
        // check whether that location exists on the destination property.
        // If not, clear it so a stale location string isn't carried over.
        const currentLocation = asset.location;
        const propertyChanged = newPropertyId !== asset.propertyId;
        if (propertyChanged && currentLocation) {
          if (!newPropertyId) {
            // Moving to no property — no location list, so clear it
            data.location = null;
          } else {
            const match = await prisma.propertyLocation.findFirst({
              where: { propertyId: newPropertyId, name: currentLocation },
              select: { id: true },
            });
            if (!match) data.location = null;
          }
        }
      }
      const updated = await prisma.asset.update({ where: { id: params.id }, data, include: { property: { select: { name: true } } } });
      bustAssetCaches(asset.userId, resolved.userId);
      const before = { ...asset as Record<string, unknown>, propertyName: (asset as { property?: { name: string } | null }).property?.name ?? null };
      const after  = { ...updated as Record<string, unknown>, propertyName: (updated as { property?: { name: string } | null }).property?.name ?? null };
      const changes = diffAsset(before, after);
      await writeAuditLog({ accountId: asset.userId, actorId: resolved.callerId, action: "asset.updated", resourceId: params.id, meta: { name: asset.name, changes } });
      return NextResponse.json({ ...updated, tags: parseTags(updated.tags) });
    }

    const {
      name, description, brand, model,
      serialNumber, location, notes, propertyId,
      tags: rawTags, priceLocked,
      rrpNote, rrpSources, rrpIsEstimate,
    } = body;

    if (!name?.trim()) return NextResponse.json({ error: "Name is required." }, { status: 400 });

    const lengthError = validateFieldLength(body);
    if (lengthError) return NextResponse.json({ error: lengthError.error, field: lengthError.field }, { status: 400 });

    const v = validateAssetFields(body);
    if (!v.ok) return NextResponse.json({ error: v.error, ...(v.field ? { field: v.field } : {}) }, { status: 400 });
    const { resolvedCategory, resolvedCondition, parsedPurchasePrice, parsedPurchaseDate, parsedWarrantyExpiry } = v;

    if (propertyId !== undefined && !(await canMoveAssetToProperty(propertyId || null, asset.userId, resolved.userId))) {
      return NextResponse.json({ error: "Invalid location." }, { status: 400 });
    }

    const updated = await prisma.asset.update({
      where: { id: params.id },
      include: { property: { select: { name: true } } },
      data: {
        name: name.trim(),
        description: description?.trim() ?? null,
        category: resolvedCategory,
        condition: resolvedCondition,
        brand: brand?.trim() ?? null,
        model: model?.trim() ?? null,
        serialNumber: serialNumber?.trim() ?? null,
        purchasePrice: parsedPurchasePrice,
        purchaseDate: parsedPurchaseDate,
        warrantyExpiry: parsedWarrantyExpiry,
        location: location?.trim() ?? null,
        notes: notes?.trim() ?? null,
        propertyId: propertyId !== undefined ? (propertyId || null) : undefined,
        tags: rawTags !== undefined ? serializeTags(rawTags) : undefined,
        priceLocked: priceLocked === true,
        quantity: body.quantity !== undefined ? Math.max(1, parseInt(body.quantity) || 1) : undefined,
        rrpNote: typeof rrpNote === "string" ? rrpNote : null,
        rrpSources: Array.isArray(rrpSources) ? rrpSources : Prisma.JsonNull,
        rrpIsEstimate: typeof rrpIsEstimate === "boolean" ? rrpIsEstimate : null,
      },
    });

    bustAssetCaches(asset.userId, resolved.userId);
    const before = { ...asset as Record<string, unknown>, propertyName: (asset as { property?: { name: string } | null }).property?.name ?? null };
    const after  = { ...updated as Record<string, unknown>, propertyName: (updated as { property?: { name: string } | null }).property?.name ?? null };
    const changes = diffAsset(before, after);
    await writeAuditLog({ accountId: asset.userId, actorId: resolved.callerId, action: "asset.updated", resourceId: params.id, meta: { name: updated.name, changes } });
    return NextResponse.json({ ...updated, tags: parseTags(updated.tags) });
  } catch {
    return NextResponse.json({ error: "Failed to update item." }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-asset:${resolved.callerId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const asset = await getAsset(params.id, resolved.userId);
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canWriteAsset(asset, resolved.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Delete DB record first (atomic). If this fails, no blobs are touched.
  const snapshot = assetSnapshot(asset as Record<string, unknown>);
  await prisma.asset.delete({ where: { id: params.id } });

  // Best-effort blob cleanup after DB is clean.
  await Promise.allSettled([
    ...asset.images.map((img) => deleteUploadedFile(img.url).catch((err) => console.error("blob delete failed (image)", img.url, err))),
    ...asset.documents.map((doc) => deleteUploadedFile(doc.url).catch((err) => console.error("blob delete failed (document)", doc.url, err))),
  ]);

  bustAssetCaches(asset.userId, resolved.userId);
  await writeAuditLog({ accountId: asset.userId, actorId: resolved.callerId, action: "asset.deleted", resourceId: params.id, meta: { name: asset.name, snapshot } });
  return NextResponse.json({ message: "Item deleted." });
}
