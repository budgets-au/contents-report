// Active-inventory resolution for the plain-Node scripts (container entrypoint,
// reset-admin). Mirrors src/lib/db-config.ts — keep the two in step:
//   config.json activeDb → DATABASE_URL (file in data dir, exists) → data/app.db (exists) → none
import * as fs from "fs";
import * as path from "path";

export const DB_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}\.db$/;
export const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));

export function resolveActiveDb() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(dataDir, "config.json"), "utf8"));
    if (cfg.activeDb === null) return null;
    if (typeof cfg.activeDb === "string" && DB_FILE_RE.test(cfg.activeDb)) return cfg.activeDb;
  } catch { /* no config yet */ }
  const candidates = [];
  const url = process.env.DATABASE_URL;
  if (url?.startsWith("file:")) {
    const abs = path.resolve(url.slice("file:".length));
    if (path.dirname(abs) === dataDir) candidates.push(path.basename(abs));
  }
  candidates.push("app.db");
  return candidates.find((n) => DB_FILE_RE.test(n) && fs.existsSync(path.join(dataDir, n))) ?? null;
}

export function listDbFiles() {
  try {
    return fs.readdirSync(dataDir).filter((n) => DB_FILE_RE.test(n)).sort();
  } catch {
    return [];
  }
}
