/**
 * Computes a human-readable diff between old and new asset field values.
 * Only fields that actually changed are included.
 */

export type FieldChange = { from: string; to: string };
export type AssetChanges = Record<string, FieldChange>;

const FIELD_LABELS: Record<string, string> = {
  name:              "Name",
  category:          "Category",
  condition:         "Condition",
  brand:             "Brand",
  model:             "Model",
  serialNumber:      "Serial No.",
  purchasePrice:     "Purchase price",
  purchaseDate:      "Purchase date",
  warrantyExpiry:    "Warranty expiry",
  location:          "Room",
  propertyName:      "Location",
  notes:             "Notes",
  description:       "Description",
  tags:              "Tags",
};

export type AssetFieldKey =
  | "name" | "category" | "condition" | "brand" | "model" | "serialNumber" | "purchasePrice"
  | "purchaseDate" | "warrantyExpiry" | "location" | "propertyName" | "notes" | "description" | "tags";

/**
 * Change records and snapshots are saved in the audit log keyed by field key
 * ("location", "propertyName", …) and translated for display with
 * the "fields" messages (location → fields.room, propertyName → fields.location). Older records were keyed by English labels; map
 * those back too. Before the Location/Room rename, "Location" meant the room
 * and "Property" the location.
 */
const LEGACY_LABELS: Record<string, AssetFieldKey> = {
  Name: "name", Category: "category", Condition: "condition", Brand: "brand", Model: "model",
  "Serial No.": "serialNumber", "Purchase price": "purchasePrice", "Purchase date": "purchaseDate",
  "Warranty expiry": "warrantyExpiry", Location: "location", Room: "location", Property: "propertyName",
  Notes: "notes", Description: "description", Tags: "tags",
};

export function fieldKeyForLabel(stored: string): AssetFieldKey | null {
  if (stored in FIELD_LABELS) return stored as AssetFieldKey;
  return LEGACY_LABELS[stored] ?? null;
}

function normalise(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.slice().sort().join(", ");
  if (v instanceof Date) return v.toISOString().split("T")[0];
  // Prisma Decimal — has .toString()
  if (typeof v === "object" && "toString" in (v as object)) return (v as { toString(): string }).toString();
  return String(v);
}

type PlainAsset = Record<string, unknown>;

export function diffAsset(before: PlainAsset, after: PlainAsset): AssetChanges {
  const changes: AssetChanges = {};
  for (const key of Object.keys(FIELD_LABELS)) {
    const a = normalise(before[key]);
    const b = normalise(after[key]);
    if (a !== b) {
      changes[key] = { from: a || "—", to: b || "—" };
    }
  }
  return changes;
}

export function assetSnapshot(asset: PlainAsset): Record<string, string> {
  const snap: Record<string, string> = {};
  for (const key of Object.keys(FIELD_LABELS)) {
    const v = normalise(asset[key]);
    if (v) snap[key] = v;
  }
  return snap;
}
