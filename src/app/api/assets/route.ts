import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { validateFieldLength, serializeTags, parseTags, validatePropertyOwnership, validateAssetFields } from "@/lib/asset-validators";
import { buildOrderBy } from "@/lib/asset-sort";
import { resolveSession } from "@/lib/share-context";
import { writeAuditLog } from "@/lib/audit";
import { assetSnapshot } from "@/lib/asset-diff";
import { rateLimit } from "@/lib/rate-limit";
import { sharedPropertyIds } from "@/lib/property-access";
const MAX_SEARCH_LENGTH = 100;
const MAX_LIMIT = 100;

export async function GET(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const rawSearch = searchParams.get("search") ?? "";
  const search = rawSearch.slice(0, MAX_SEARCH_LENGTH);
  const category = searchParams.get("category") ?? "";
  const location = searchParams.get("location") ?? "";
  const tag = searchParams.get("tag") ?? "";
  const propertyId = searchParams.get("propertyId") ?? "";
  const sort = searchParams.get("sort") ?? "date-desc";
  const idsOnly = searchParams.get("idsOnly") === "true";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(searchParams.get("limit") ?? "20") || 20));

  const orderBy = buildOrderBy(sort);

  // Assets the caller can see: their own, plus any in a property shared with them.
  const shareIds = await sharedPropertyIds(resolved.userId, "VIEW");
  const ownership = shareIds.length
    ? { OR: [{ userId: resolved.userId }, { propertyId: { in: shareIds } }] }
    : { userId: resolved.userId };

  const and: Record<string, unknown>[] = [ownership];
  if (search) {
    and.push({ OR: [
      { name: { contains: search } },
      { brand: { contains: search } },
      { model: { contains: search } },
      { serialNumber: { contains: search } },
    ] });
  }
  if (category) and.push({ category });
  if (location === "__none__") and.push({ OR: [{ location: null }, { location: "" }] });
  else if (location) and.push({ location });
  if (tag) and.push({ tags: { contains: `"${tag}"` } });
  if (propertyId) and.push({ propertyId });

  const where: Record<string, unknown> = { AND: and };

  // Lightweight ID-only mode for select-all
  if (idsOnly) {
    const ids = await prisma.asset.findMany({ where, select: { id: true }, orderBy });
    return NextResponse.json({ ids: ids.map((a) => a.id) });
  }

  const [assets, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      select: {
        id: true, name: true, brand: true, model: true, serialNumber: true,
        category: true, condition: true, purchasePrice: true, location: true,
        propertyId: true, tags: true, priceLocked: true, isInsured: true,
        rrpNote: true, rrpSources: true, rrpIsEstimate: true, qrCode: true, quantity: true,
        createdAt: true, updatedAt: true,
        images: { where: { isPrimary: true }, take: 1 },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.asset.count({ where }),
  ]);

  // Tags are stored as a JSON string on SQLite — return as an array to clients.
  const assetsOut = assets.map((a) => ({ ...a, tags: parseTags(a.tags) }));

  return NextResponse.json({ assets: assetsOut, total, page, limit });
}

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`create-asset:${resolved.userId}`, 30, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }


  try {
    const body = await req.json();
    const {
      name, description, brand, model,
      serialNumber, location, notes, propertyId,
      tags: rawTags, priceLocked, quantity,
      rrpNote, rrpSources, rrpIsEstimate,
      stagedImages,
    } = body;

    if (!name?.trim()) return NextResponse.json({ error: "Name is required." }, { status: 400 });

    const lengthError = validateFieldLength(body);
    if (lengthError) return NextResponse.json({ error: lengthError.error, field: lengthError.field }, { status: 400 });

    const v = validateAssetFields(body);
    if (!v.ok) return NextResponse.json({ error: v.error, ...(v.field ? { field: v.field } : {}) }, { status: 400 });
    const { resolvedCategory, resolvedCondition, parsedPurchasePrice, parsedPurchaseDate, parsedWarrantyExpiry } = v;

    const resolvedPropertyId = propertyId || null;
    if (!(await validatePropertyOwnership(resolvedPropertyId, resolved.userId))) {
      return NextResponse.json({ error: "Invalid location." }, { status: 400 });
    }

    // An asset created in a property belongs to that property's OWNER (the
    // caller may be a sharee with EDIT access); the caller is the audit actor.
    let ownerId = resolved.userId;
    if (resolvedPropertyId) {
      const prop = await prisma.property.findUnique({ where: { id: resolvedPropertyId }, select: { userId: true } });
      if (prop) ownerId = prop.userId;
    }

    type StagedImage = { url: string; size?: number; isPrimary: boolean };
    // Staged uploads are local files under the user's own staging directory.
    // Require the exact prefix and reject any path traversal so a caller can't
    // reference another user's files or escape the uploads root.
    const stagingPathPrefix = `/uploads/staging/${resolved.userId}/`;
    const validStagedImages = Array.isArray(stagedImages)
      ? (stagedImages as StagedImage[]).filter(img => {
          if (typeof img.url !== "string") return false;
          return img.url.startsWith(stagingPathPrefix) && !img.url.includes("..");
        })
      : [];

    const asset = await prisma.$transaction(async (tx) => {
      const newAsset = await tx.asset.create({
        data: {
          userId: ownerId,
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
          location: location?.trim() || null,
          notes: notes?.trim() ?? null,
          propertyId: resolvedPropertyId,
          tags: serializeTags(rawTags),
          priceLocked: priceLocked === true,
          quantity: Math.max(1, parseInt(quantity) || 1),
          rrpNote: typeof rrpNote === "string" ? rrpNote : null,
          rrpSources: Array.isArray(rrpSources) ? rrpSources : Prisma.JsonNull,
          rrpIsEstimate: typeof rrpIsEstimate === "boolean" ? rrpIsEstimate : null,
        },
      });

      if (validStagedImages.length > 0) {
        await tx.assetImage.createMany({
          data: validStagedImages.map((img) => ({
            assetId: newAsset.id,
            filename: img.url.split("/").pop() ?? "image",
            url: img.url,
            size: img.size ?? 0,
            altText: newAsset.name,
            isPrimary: img.isPrimary,
          })),
        });
      }

      return newAsset;
    });

    revalidateTag(userAssetsTag(ownerId));
    if (resolved.userId !== ownerId) revalidateTag(userAssetsTag(resolved.userId));
    const snapshot = assetSnapshot(asset as Record<string, unknown>);
    await writeAuditLog({ accountId: ownerId, actorId: resolved.callerId, action: "asset.created", resourceId: asset.id, meta: { name: asset.name, snapshot } });
    const afterCount = await prisma.asset.count({ where: { userId: ownerId } });
    return NextResponse.json({ ...asset, tags: parseTags(asset.tags), firstAsset: afterCount === 1 }, { status: 201 });
  } catch (error) {
    console.error("[assets POST] error:", error);
    return NextResponse.json({ error: "Failed to create item." }, { status: 500 });
  }
}
