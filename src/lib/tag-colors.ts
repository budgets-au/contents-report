const DEFAULT_COLORS = [
  "#3b82f6", "#8b5cf6", "#059669", "#f43f5e", "#d97706",
  "#0891b2", "#f97316", "#ec4899", "#0d9488", "#6366f1",
  "#65a30d", "#d946ef", "#0ea5e9", "#ef4444", "#16a34a",
  "#a855f7", "#ca8a04", "#1d4ed8", "#e11d48", "#6d28d9",
];

// Legacy palette indices → hex, for migrating old localStorage data
const LEGACY_HEX = DEFAULT_COLORS;

const STORAGE_KEY = "av-tag-colors";

function load(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, unknown>;
    let changed = false;
    const out: Record<string, string> = {};
    for (const [tag, val] of Object.entries(raw)) {
      if (typeof val === "number") {
        out[tag] = LEGACY_HEX[val % LEGACY_HEX.length];
        changed = true;
      } else if (typeof val === "string") {
        out[tag] = val;
      }
    }
    if (changed) save(out);
    return out;
  } catch { return {}; }
}

function save(a: Record<string, string>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(a));
}

/** Returns the hex color for a tag, assigning one if not yet set. */
export function tagColor(tag: string): string {
  const assignments = load();
  if (assignments[tag]) return assignments[tag];
  const used = new Set(Object.values(assignments));
  const chosen = DEFAULT_COLORS.find((c) => !used.has(c)) ?? DEFAULT_COLORS[0];
  assignments[tag] = chosen;
  save(assignments);
  return chosen;
}

/** Manually set the hex color for a tag. */
export function setTagColor(tag: string, hex: string) {
  const assignments = load();
  assignments[tag] = hex;
  save(assignments);
}

export function renameTagColor(oldTag: string, newTag: string) {
  const assignments = load();
  if (assignments[oldTag]) {
    assignments[newTag] = assignments[oldTag];
    delete assignments[oldTag];
    save(assignments);
  }
}

export function deleteTagColor(tag: string) {
  const assignments = load();
  delete assignments[tag];
  save(assignments);
}
