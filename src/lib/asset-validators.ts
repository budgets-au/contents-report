import { prisma } from "./prisma";
// Pure tag helpers live in a client-safe module; re-export for server callers.
import { sanitizeTagArray, serializeTags, parseTags } from "./tags";
export { sanitizeTagArray, serializeTags, parseTags };

// Asset condition is a plain string column on SQLite (no DB enum).
// Validated against this list at the application layer.
export const ASSET_CONDITIONS = ["NEW", "EXCELLENT", "GOOD", "FAIR", "POOR"] as const;
export type AssetConditionValue = (typeof ASSET_CONDITIONS)[number];

export const MAX_FIELD_LENGTHS: Record<string, number> = {
  name: 200, brand: 100, model: 100, serialNumber: 100,
  location: 200, description: 5000, notes: 2000, rrpNote: 500,
};

export function validateFieldLength(fields: Record<string, unknown>): { error: string; field: string } | null {
  for (const [field, max] of Object.entries(MAX_FIELD_LENGTHS)) {
    const val = fields[field];
    if (typeof val === "string" && val.length > max) {
      return { error: `${field} is too long (max ${max} characters).`, field };
    }
  }
  return null;
}

export const MAX_PRICE = 99_999_999.99;

export function parsePositiveFloat(value: unknown): number | null {
  if (!value) return null;
  const n = parseFloat(String(value));
  if (isNaN(n) || n < 0 || !isFinite(n)) return null;
  return n;
}

export function validatePriceField(value: unknown, fieldName = "Price"): string | null {
  if (!value) return null;
  const n = parseFloat(String(value));
  if (isNaN(n) || n < 0 || !isFinite(n)) return `${fieldName} must be a positive number.`;
  if (n > MAX_PRICE) return `${fieldName} is too large (max $${MAX_PRICE.toLocaleString()}).`;
  return null;
}

/**
 * Verify a user may assign an asset to a propertyId — i.e. they own the
 * property OR it is shared with them with the EDIT role.
 * Returns true when propertyId is null/undefined (no property is fine).
 * Returns false when the property doesn't exist or the user has no edit access.
 */
export async function validatePropertyOwnership(
  propertyId: string | null | undefined,
  userId: string
): Promise<boolean> {
  if (!propertyId) return true;
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    select: { userId: true },
  });
  if (!property) return false;
  if (property.userId === userId) return true;
  const share = await prisma.propertyShare.findUnique({
    where: { propertyId_userId: { propertyId, userId } },
    select: { role: true },
  });
  return share?.role === "EDIT";
}

const VALID_CONDITIONS = new Set<string>(ASSET_CONDITIONS);

type AssetFieldValidation =
  | { ok: false; error: string; field?: string }
  | {
      ok: true;
      resolvedCategory: string;
      resolvedCondition: AssetConditionValue;
      parsedPurchasePrice: number | null;
      parsedPurchaseDate: Date | null;
      parsedWarrantyExpiry: Date | null;
    };

export function validateAssetFields(body: Record<string, unknown>): AssetFieldValidation {
  const { category, condition, purchasePrice, purchaseDate, warrantyExpiry } = body;

  const resolvedCategory = typeof category === "string" && category.trim() ? category.trim() : "Other";
  const resolvedCondition: AssetConditionValue = typeof condition === "string" && VALID_CONDITIONS.has(condition) ? (condition as AssetConditionValue) : "GOOD";

  const priceError = validatePriceField(purchasePrice, "Purchase price");
  if (priceError) return { ok: false, error: priceError, field: "purchasePrice" };
  const parsedPurchasePrice = parsePositiveFloat(purchasePrice);

  const parsedPurchaseDate = purchaseDate ? new Date(purchaseDate as string) : null;
  const parsedWarrantyExpiry = warrantyExpiry ? new Date(warrantyExpiry as string) : null;

  if (parsedPurchaseDate && isNaN(parsedPurchaseDate.getTime())) return { ok: false, error: "Invalid purchase date.", field: "purchaseDate" };
  if (parsedPurchaseDate && parsedPurchaseDate > new Date()) return { ok: false, error: "Purchase date cannot be in the future.", field: "purchaseDate" };
  if (parsedWarrantyExpiry && isNaN(parsedWarrantyExpiry.getTime())) return { ok: false, error: "Invalid warranty expiry date.", field: "warrantyExpiry" };

  return { ok: true, resolvedCategory, resolvedCondition, parsedPurchasePrice, parsedPurchaseDate, parsedWarrantyExpiry };
}

// RFC 5322–compliant email regex — shared across all routes
export const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// Account usernames (self-hosted; no email). Normalize to lowercase.
export function normalizeUsername(raw: unknown): string {
  return (typeof raw === "string" ? raw : "").trim().toLowerCase();
}

/** Returns null if valid, else an error message. Validation applies to new/changed usernames. */
export function validateUsername(raw: unknown): string | null {
  const u = normalizeUsername(raw);
  if (u.length < 3) return "Username must be at least 3 characters.";
  if (u.length > 30) return "Username must be at most 30 characters.";
  if (!/^[a-z0-9._-]+$/.test(u)) return "Username may only contain letters, numbers, and . _ -";
  return null;
}
