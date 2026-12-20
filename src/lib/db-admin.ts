import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { revalidateTag } from "next/cache";
import Database from "better-sqlite3";
import JSZip from "jszip";
import { resetPrismaClient } from "@/lib/prisma";
import { dataDir, dbFilePath, getActiveDbName, getActiveDbPath, isValidDbFileName, setActiveDbName } from "@/lib/db-config";
import { snapshotDb, verifyInventoryDb } from "@/lib/backup";
import { invalidateAnthropicCache } from "@/lib/anthropic";

// Inventory (database) management: create, open/switch, import, export, delete.
// All callers must enforce admin (or, for setup, "no database yet").

const execFileAsync = promisify(execFile);
const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads");

export class InventoryError extends Error {}

// Serialise create/switch/import/delete so two admins can't race each other.
let lock: Promise<unknown> = Promise.resolve();
export function withInventoryLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = lock.then(fn, fn);
  lock = run.catch(() => {});
  return run;
}

/** Apply all Prisma migrations to a database file (creating it if missing). */
export async function migrateDb(dbName: string): Promise<void> {
  const file = dbFilePath(dbName);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const bin = path.join(process.cwd(), "node_modules", ".bin", process.platform === "win32" ? "prisma.cmd" : "prisma");
  try {
    await execFileAsync(bin, ["migrate", "deploy"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: `file:${file}` },
      timeout: 120_000,
    });
  } catch (err) {
    const e = err as { stderr?: string; stdout?: string; message?: string };
    console.error("[inventory] migrate deploy failed:", e.stderr || e.stdout || e.message);
    throw new InventoryError("Database migration failed — see server logs.");
  }
}

function userIds(file: string | null): string[] {
  if (!file || !fs.existsSync(file)) return [];
  try {
    const db = new Database(file, { readonly: true, fileMustExist: true });
    try { return (db.prepare("SELECT id FROM users").all() as { id: string }[]).map((r) => r.id); } finally { db.close(); }
  } catch {
    return [];
  }
}

/**
 * Drop cached page data for every user of these databases. Cached queries are
 * keyed by user id, and an account can exist (same id) in more than one
 * inventory, so a switch/restore must not serve the previous inventory's data.
 */
export function purgeInventoryCaches(files: (string | null)[]): void {
  const ids = new Set(files.flatMap(userIds));
  for (const id of Array.from(ids)) {
    for (const tag of [`assets-${id}`, `user-prefs-${id}`, `user-${id}`, `worklist-${id}`, `audits-${id}`]) {
      revalidateTag(tag);
    }
  }
  revalidateTag("admin-stats");
}

/**
 * Copy an account (and, optionally, app settings incl. the encrypted API key)
 * from one database into another. The account keeps its id and password hash,
 * so the person stays signed in, and goes through onboarding in the target to
 * create its first property and categories.
 */
function copyAccount(fromFile: string, toFile: string, userId: string, opts: { asAdmin: boolean; settings: boolean }): boolean {
  const db = new Database(toFile, { fileMustExist: true });
  try {
    db.prepare("ATTACH DATABASE ? AS src").run(fromFile);
    // User.username is @map'd to the legacy "email" column.
    const src = db.prepare("SELECT email AS username FROM src.users WHERE id = ?").get(userId) as { username: string } | undefined;
    if (!src) return false;
    const clash = db.prepare("SELECT id FROM main.users WHERE id = ? OR email = ?").get(userId, src.username);
    if (clash) return false;
    db.transaction(() => {
      db.prepare("INSERT INTO main.users SELECT * FROM src.users WHERE id = ?").run(userId);
      db.prepare(
        "UPDATE main.users SET onboardingComplete = 0, mustChangePassword = 0, aiUsageMonth = 0, inputTokensMonth = 0, outputTokensMonth = 0, isAdmin = CASE WHEN ? THEN 1 ELSE isAdmin END WHERE id = ?",
      ).run(opts.asAdmin ? 1 : 0, userId);
      if (opts.settings) {
        db.prepare("DELETE FROM main.app_settings").run();
        db.prepare("INSERT INTO main.app_settings SELECT * FROM src.app_settings").run();
      }
    })();
    return true;
  } finally {
    db.close();
  }
}

/** Create a new, migrated inventory. The creating admin is copied in as admin. */
export async function createInventory(dbName: string, creatorId: string | null): Promise<void> {
  const file = dbFilePath(dbName);
  if (fs.existsSync(file)) throw new InventoryError("A workspace with that name already exists.");
  try {
    await migrateDb(dbName);
    const active = getActiveDbPath();
    if (creatorId && active) {
      copyAccount(active, file, creatorId, { asAdmin: true, settings: true });
    }
  } catch (err) {
    // Don't leave a half-made inventory behind.
    for (const f of [file, `${file}-wal`, `${file}-shm`]) {
      try { fs.unlinkSync(f); } catch {}
    }
    throw err;
  }
}

export interface SwitchResult {
  /** False when the acting admin's account doesn't exist in the target — they must sign in again. */
  stillSignedIn: boolean;
}

/**
 * Make `dbName` the active inventory: validate, migrate, swap the connection,
 * purge caches. If the target has no admin, the acting admin is copied in so
 * the instance can't be locked out.
 */
export async function switchInventory(dbName: string, actorId: string | null): Promise<SwitchResult> {
  const file = dbFilePath(dbName);
  if (!fs.existsSync(file)) throw new InventoryError("Workspace not found.");
  try { verifyInventoryDb(file); } catch (err) {
    throw new InventoryError(err instanceof Error ? err.message : "Invalid database.");
  }
  await migrateDb(dbName); // bring older files up to the current schema

  const previous = getActiveDbPath();
  if (actorId && previous && previous !== file) {
    const db = new Database(file, { readonly: true, fileMustExist: true });
    const admins = (db.prepare("SELECT COUNT(*) AS n FROM users WHERE isAdmin = 1").get() as { n: number }).n;
    db.close();
    if (admins === 0) copyAccount(previous, file, actorId, { asAdmin: true, settings: false });
  }

  await resetPrismaClient();
  setActiveDbName(dbName);
  invalidateAnthropicCache();
  purgeInventoryCaches([previous, file]);

  return { stillSignedIn: !!actorId && userIds(file).includes(actorId) };
}

/** Delete an inactive inventory's database file. Its backups are kept. */
export function deleteInventory(dbName: string): void {
  if (dbName === getActiveDbName()) throw new InventoryError("You can't delete the active workspace. Switch to another one first.");
  const file = dbFilePath(dbName);
  if (!fs.existsSync(file)) throw new InventoryError("Workspace not found.");
  for (const f of [file, `${file}-wal`, `${file}-shm`]) {
    try { fs.unlinkSync(f); } catch {}
  }
}

// ─── Export / import ──────────────────────────────────────────────────────────

/** Upload URLs referenced by a database (plus thumbnail siblings that exist). */
function referencedUploads(file: string): string[] {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  const urls = new Set<string>();
  try {
    for (const sql of [
      "SELECT url FROM asset_images",
      "SELECT url FROM asset_documents",
      "SELECT url FROM worklist_photos",
      "SELECT image AS url FROM users WHERE image IS NOT NULL",
    ]) {
      try {
        for (const r of db.prepare(sql).all() as { url: string | null }[]) if (r.url) urls.add(r.url);
      } catch { /* table missing in an older schema */ }
    }
  } finally {
    db.close();
  }
  const out: string[] = [];
  for (const url of Array.from(urls)) {
    const rel = safeUploadRel(url.startsWith("/uploads/") ? url.slice("/uploads/".length) : "");
    if (!rel) continue;
    out.push(rel);
    const ext = path.extname(rel);
    if (ext) out.push(rel.slice(0, -ext.length) + "_thumb" + ext);
  }
  return out.filter((rel) => fs.existsSync(path.join(UPLOADS_ROOT, rel)));
}

const UPLOAD_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic", ".pdf"]);

/** Normalised path relative to the uploads root, or null if unsafe / not an upload file. */
function safeUploadRel(rel: string): string | null {
  if (!rel || rel.includes("\0") || rel.includes("\\")) return null;
  const norm = path.posix.normalize(rel);
  if (norm.startsWith("/") || norm.startsWith("..") || norm.split("/").some((p) => p === ".." || p.startsWith("."))) return null;
  if (!UPLOAD_EXTS.has(path.posix.extname(norm).toLowerCase())) return null;
  const abs = path.resolve(UPLOADS_ROOT, norm);
  if (!abs.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return norm;
}

/**
 * Build an export zip for an inventory: a consistent snapshot as `<name>.db`
 * plus every upload it references under `uploads/`. Returns a temp file path
 * the caller streams and then deletes.
 */
export async function exportInventory(dbName: string): Promise<string> {
  const src = dbFilePath(dbName);
  if (!fs.existsSync(src)) throw new InventoryError("Workspace not found.");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cr-export-"));
  const snap = path.join(tmp, dbName);
  await snapshotDb(src, snap);

  const zip = new JSZip();
  zip.file(dbName, fs.createReadStream(snap));
  for (const rel of referencedUploads(snap)) {
    zip.file(`uploads/${rel}`, fs.createReadStream(path.join(UPLOADS_ROOT, rel)));
  }
  zip.file("manifest.json", JSON.stringify({ app: "contents-report", kind: "inventory-export", version: 1, database: dbName, created_at: new Date().toISOString() }, null, 2));

  const out = path.join(tmp, `${dbName.replace(/\.db$/, "")}-export.zip`);
  await new Promise<void>((resolve, reject) => {
    zip.generateNodeStream({ type: "nodebuffer", streamFiles: true, compression: "STORE" })
      .pipe(fs.createWriteStream(out))
      .on("finish", () => resolve())
      .on("error", reject);
  });
  fs.rmSync(snap, { force: true });
  return out;
}

const MAX_IMPORT_DB_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_IMPORT_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Import an inventory from an uploaded `.db` file or an export `.zip`
 * (database + uploads). The database is validated, saved as `dbName` (never
 * overwriting), and upload files are added without replacing existing ones.
 * It is not opened — switch to it separately.
 */
export async function importInventory(buf: Buffer, dbName: string): Promise<{ uploadsAdded: number; uploadsSkipped: number }> {
  if (!isValidDbFileName(dbName)) throw new InventoryError("Invalid workspace name.");
  const target = dbFilePath(dbName);
  if (fs.existsSync(target)) throw new InventoryError("A workspace with that name already exists.");

  const isZip = buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b;
  let dbBytes: Buffer;
  let zip: JSZip | null = null;
  if (isZip) {
    try { zip = await JSZip.loadAsync(buf); } catch { throw new InventoryError("Could not read the zip file."); }
    const dbEntries = Object.values(zip.files).filter((f) => !f.dir && !f.name.includes("/") && f.name.endsWith(".db"));
    if (dbEntries.length !== 1) throw new InventoryError("The zip must contain exactly one .db file at its top level.");
    dbBytes = await dbEntries[0].async("nodebuffer");
  } else {
    dbBytes = buf;
  }
  if (dbBytes.length > MAX_IMPORT_DB_BYTES) throw new InventoryError("Database is too large.");

  fs.mkdirSync(dataDir(), { recursive: true });
  const staged = `${target}.import-${process.pid}-${Date.now()}`;
  fs.writeFileSync(staged, dbBytes);
  try {
    try { verifyInventoryDb(staged); } catch (err) {
      throw new InventoryError(err instanceof Error ? err.message : "Invalid database.");
    }
    if (fs.existsSync(target)) throw new InventoryError("A workspace with that name already exists.");
    fs.renameSync(staged, target);
  } catch (err) {
    try { fs.rmSync(staged, { force: true }); } catch {}
    throw err;
  }

  let uploadsAdded = 0, uploadsSkipped = 0;
  if (zip) {
    for (const entry of Object.values(zip.files)) {
      if (entry.dir || !entry.name.startsWith("uploads/")) continue;
      const rel = safeUploadRel(entry.name.slice("uploads/".length));
      if (!rel) { uploadsSkipped++; continue; }
      const abs = path.join(UPLOADS_ROOT, rel);
      if (fs.existsSync(abs)) { uploadsSkipped++; continue; } // never overwrite
      const data = await entry.async("nodebuffer");
      if (data.length > MAX_IMPORT_FILE_BYTES) { uploadsSkipped++; continue; }
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, data, { flag: "wx" });
      uploadsAdded++;
    }
  }
  return { uploadsAdded, uploadsSkipped };
}

/** Basic counts for the inventory list (read-only, works on inactive files). */
export function inventoryStats(dbName: string): { users: number; assets: number } | null {
  try {
    const db = new Database(dbFilePath(dbName), { readonly: true, fileMustExist: true });
    try {
      const users = (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
      const assets = (db.prepare("SELECT COUNT(*) AS n FROM assets").get() as { n: number }).n;
      return { users, assets };
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}
