import { prisma } from "@/lib/prisma";

export type PropertyRole = "OWNER" | "EDIT" | "VIEW";

/** Property IDs shared *to* this user. minRole "EDIT" → only edit shares; "VIEW" → view+edit. */
export async function sharedPropertyIds(userId: string, minRole: "VIEW" | "EDIT" = "VIEW"): Promise<string[]> {
  const shares = await prisma.propertyShare.findMany({
    where: { userId, ...(minRole === "EDIT" ? { role: "EDIT" } : {}) },
    select: { propertyId: true },
  });
  return shares.map((s) => s.propertyId);
}

/** The user's role on a property: OWNER, EDIT, VIEW, or null (no access). */
export async function propertyRole(propertyId: string, userId: string): Promise<PropertyRole | null> {
  const property = await prisma.property.findUnique({ where: { id: propertyId }, select: { userId: true } });
  if (!property) return null;
  if (property.userId === userId) return "OWNER";
  const share = await prisma.propertyShare.findUnique({
    where: { propertyId_userId: { propertyId, userId } },
    select: { role: true },
  });
  if (!share) return null;
  return share.role === "EDIT" ? "EDIT" : "VIEW";
}

/** True if the user may read the property (owner or any share). */
export async function canViewProperty(propertyId: string, userId: string): Promise<boolean> {
  return (await propertyRole(propertyId, userId)) !== null;
}

/** True if the user may modify assets in the property (owner or EDIT share). */
export async function canEditProperty(propertyId: string, userId: string): Promise<boolean> {
  const role = await propertyRole(propertyId, userId);
  return role === "OWNER" || role === "EDIT";
}

/**
 * Prisma `where` fragment for the assets a user can READ: their own, plus any
 * asset in a property shared with them (view or edit). Returns the narrow
 * `{ userId }` form when nothing is shared so existing indexes are used.
 */
export async function assetWhereForUser(userId: string): Promise<{ userId: string } | { OR: [{ userId: string }, { propertyId: { in: string[] } }] }> {
  const ids = await sharedPropertyIds(userId, "VIEW");
  if (ids.length === 0) return { userId };
  return { OR: [{ userId }, { propertyId: { in: ids } }] };
}

/**
 * True if an asset owned by `assetOwnerId` may be moved into `propertyId` by
 * `callerId`. The destination must belong to the asset's owner (so a sharee
 * can't pull an owner's asset into their own or a third party's property) and
 * the caller must be able to edit it. `null` (no property) is always allowed.
 */
/** Writable if owned, or in a property shared with EDIT. VIEW is read-only. */
export async function canWriteAsset(asset: { userId: string; propertyId: string | null }, userId: string): Promise<boolean> {
  if (asset.userId === userId) return true;
  return asset.propertyId ? canEditProperty(asset.propertyId, userId) : false;
}

/** Readable if owned, or in a property shared with the user (VIEW or EDIT). */
export async function canReadAsset(asset: { userId: string; propertyId: string | null }, userId: string): Promise<boolean> {
  if (asset.userId === userId) return true;
  return asset.propertyId ? canViewProperty(asset.propertyId, userId) : false;
}

export async function canMoveAssetToProperty(propertyId: string | null, assetOwnerId: string, callerId: string): Promise<boolean> {
  if (!propertyId) return true;
  const property = await prisma.property.findUnique({ where: { id: propertyId }, select: { userId: true } });
  if (!property || property.userId !== assetOwnerId) return false;
  return canEditProperty(propertyId, callerId);
}
