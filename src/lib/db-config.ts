import * as fs from "fs";
import * as path from "path";

// Inventories: each one is a SQLite file in the data directory. Which one is
// active is recorded in <data>/config.json (it can't live in a database — we
// need it before any database is open). No database is needed at startup: with
// none configured the app sends the first visitor to /setup.
//
// Resolution order for the active database:
//   1. config.json { activeDb }
//   2. DATABASE_URL (legacy installs), if it is a file inside the data dir that exists
//   3. <data>/app.db, if it exists (legacy default)
//   4. none → setup
// When 2 or 3 matches, it is written to config.json so the choice is stable.
//
// scripts/lib/active-db.mjs duplicates this resolution for the container
// entrypoint — keep the two in step.

export const DB_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}\.db$/;

export function dataDir(): string {
  return path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
}

function configPath(): string {
  return path.join(dataDir(), "config.json");
}

export function isValidDbFileName(name: string): boolean {
  return DB_FILE_RE.test(name);
}

/** "Mum's House" → "mums-house.db"; null if nothing usable remains. */
export function toDbFileName(label: string): string | null {
  const slug = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (!slug) return null;
  const name = `${slug}.db`;
  return isValidDbFileName(name) ? name : null;
}

/** Absolute path for a database file name, or throws if the name is unsafe. */
/** Display name for a workspace file: "beach-house.db" → "Beach House". */
export function dbLabel(name: string): string {
  return name
    .replace(/\.db$/, "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function dbFilePath(name: string): string {
  if (!isValidDbFileName(name)) throw new Error("Invalid database name.");
  return path.join(dataDir(), name);
}

// In-memory copy of the active name (shared across route bundles via globalThis).
// Only this process changes config.json, so it stays authoritative.
const g = globalThis as unknown as { __activeDb?: string | null };

function readConfig(): { activeDb?: string | null } {
  try {
    return JSON.parse(fs.readFileSync(configPath(), "utf8"));
  } catch {
    return {};
  }
}

export function setActiveDbName(name: string | null): void {
  if (name !== null && !isValidDbFileName(name)) throw new Error("Invalid database name.");
  fs.mkdirSync(dataDir(), { recursive: true });
  const tmp = `${configPath()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ activeDb: name }, null, 2));
  fs.renameSync(tmp, configPath());
  g.__activeDb = name;
}

/** File name of the active database, or null when none is configured. */
export function getActiveDbName(): string | null {
  if (g.__activeDb !== undefined) return g.__activeDb;
  const resolved = resolveActiveDbName();
  // Cache only a positive result; "none" is re-checked so setup in another
  // tab / a manually placed app.db is picked up.
  if (resolved) g.__activeDb = resolved;
  return resolved;
}

function resolveActiveDbName(): string | null {
  const cfg = readConfig();
  if (cfg.activeDb && isValidDbFileName(cfg.activeDb)) {
    return cfg.activeDb;
  }
  if ("activeDb" in cfg && cfg.activeDb === null) return null; // explicitly none

  const candidates: string[] = [];
  const url = process.env.DATABASE_URL;
  if (url?.startsWith("file:")) {
    const abs = path.resolve(url.slice("file:".length));
    if (path.dirname(abs) === dataDir()) candidates.push(path.basename(abs));
  }
  candidates.push("app.db");
  for (const name of candidates) {
    if (isValidDbFileName(name) && fs.existsSync(path.join(dataDir(), name))) {
      try { setActiveDbName(name); } catch { /* read-only data dir: still usable */ }
      return name;
    }
  }
  return null;
}

export function getActiveDbPath(): string | null {
  const name = getActiveDbName();
  return name ? path.join(dataDir(), name) : null;
}

export interface DbFileInfo {
  name: string;
  label: string;
  size: number;
  modifiedAt: string;
  active: boolean;
}

/** All inventory databases in the data directory. */
export function listDbFiles(): DbFileInfo[] {
  const dir = dataDir();
  if (!fs.existsSync(dir)) return [];
  const active = getActiveDbName();
  return fs.readdirSync(dir)
    .filter(isValidDbFileName)
    .map((name) => {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      let size = st.size;
      try { size += fs.statSync(`${full}-wal`).size; } catch { /* no WAL */ }
      return { name, label: dbLabel(name), size, modifiedAt: st.mtime.toISOString(), active: name === active };
    })
    .filter((f) => fs.statSync(path.join(dir, f.name)).isFile())
    .sort((a, b) => (a.active === b.active ? a.label.localeCompare(b.label) : a.active ? -1 : 1));
}
