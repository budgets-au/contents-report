// Pure, client-safe tag helpers. Tags are stored as a JSON-encoded string
// array on SQLite (no native array type). This module has NO server-only
// imports so it can be used from client components too.

export function sanitizeTagArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(
    raw.filter((t): t is string => typeof t === "string")
       .map((t) => t.trim().toLowerCase().slice(0, 50))
       .filter(Boolean)
  )).slice(0, 20);
}

export function serializeTags(raw: unknown): string {
  return JSON.stringify(sanitizeTagArray(raw));
}

export function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((t): t is string => typeof t === "string");
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}
