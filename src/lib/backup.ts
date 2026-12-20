import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import AdmZip from "adm-zip";
import Database from "better-sqlite3";
import { resetPrismaClient } from "@/lib/prisma";
import { dataDir, getActiveDbName, dbFilePath, isValidDbFileName } from "@/lib/db-config";

// DB-only backups, kept per inventory under <data>/backups/<inventory>/. Each
// backup is a zip holding a consistent SQLite snapshot (app.db) + a manifest.
// Uploads are NOT included — restore replaces only the database file.

export const DEFAULT_RETENTION = 7; // auto-backups kept; manual/pre-restore are never pruned
const APP = "contents-report";

export interface BackupInfo {
  filename: string;
  size: number;
  created_at: string;
  kind: "manual" | "auto" | "pre-restore";
}
interface Manifest { version: 1; created_at: string; kind: BackupInfo["kind"]; inventory: string }

function requireActive(): string {
  const name = getActiveDbName();
  if (!name) throw new Error("No database is configured.");
  return name;
}

function backupsDir(dbName: string): string {
  if (!isValidDbFileName(dbName)) throw new Error("Invalid database name.");
  const dir = path.join(dataDir(), "backups", dbName.replace(/\.db$/, ""));
  // One-time move: before per-inventory folders, app.db's backups sat directly in backups/.
  if (dbName === "app.db" && !fs.existsSync(dir)) {
    const legacy = path.join(dataDir(), "backups");
    const zips = fs.existsSync(legacy) ? fs.readdirSync(legacy).filter((f) => f.endsWith(".zip")) : [];
    if (zips.length) {
      fs.mkdirSync(dir, { recursive: true });
      for (const f of zips) { try { fs.renameSync(path.join(legacy, f), path.join(dir, f)); } catch {} }
    }
  }
  return dir;
}
function ts(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
function isSafeFilename(f: string): boolean {
  return /^[A-Za-z0-9._-]+\.zip$/.test(f) && !f.includes("..");
}

/** Consistent point-in-time copy of any SQLite file (safe while it's being written). */
export async function snapshotDb(srcPath: string, destPath: string): Promise<void> {
  const db = new Database(srcPath, { readonly: true, fileMustExist: true });
  try {
    await db.backup(destPath);
  } finally {
    db.close();
  }
}

async function writeBackupZip(dbName: string, kind: BackupInfo["kind"]): Promise<BackupInfo> {
  const dir = backupsDir(dbName);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cr-bk-"));
  try {
    const snap = path.join(tmp, "app.db");
    await snapshotDb(dbFilePath(dbName), snap);
    const manifest: Manifest = { version: 1, created_at: new Date().toISOString(), kind, inventory: dbName };
    const zip = new AdmZip();
    zip.addLocalFile(snap);
    zip.addFile("manifest.json", Buffer.from(JSON.stringify(manifest, null, 2)));
    const filename = `${APP}-${ts()}-${kind}.zip`;
    const outPath = path.join(dir, filename);
    zip.writeZip(outPath);
    return { filename, size: fs.statSync(outPath).size, created_at: manifest.created_at, kind };
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
}

/** Back up an inventory (default: the active one). */
export function createBackup(kind: BackupInfo["kind"] = "manual", dbName: string = requireActive()): Promise<BackupInfo> {
  return writeBackupZip(dbName, kind);
}

export function listBackups(dbName: string = requireActive()): BackupInfo[] {
  const dir = backupsDir(dbName);
  if (!fs.existsSync(dir)) return [];
  const out: BackupInfo[] = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".zip"))) {
    const full = path.join(dir, f);
    const stat = fs.statSync(full);
    let manifest: Manifest | null = null;
    try {
      const e = new AdmZip(full).getEntry("manifest.json");
      if (e) manifest = JSON.parse(e.getData().toString("utf8"));
    } catch {}
    const kindFromName = (f.match(/-(manual|auto|pre-restore)\.zip$/)?.[1] ?? "manual") as BackupInfo["kind"];
    out.push({
      filename: f,
      size: stat.size,
      created_at: manifest?.created_at ?? stat.mtime.toISOString(),
      kind: manifest?.kind ?? kindFromName,
    });
  }
  return out.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function deleteBackup(filename: string): void {
  if (!isSafeFilename(filename)) throw new Error("invalid filename");
  const full = path.join(backupsDir(requireActive()), filename);
  if (!fs.existsSync(full)) throw new Error("not found");
  fs.unlinkSync(full);
}

// Prune only `auto` backups beyond `keep`; manual and pre-restore are kept.
export function pruneBackups(keep: number = DEFAULT_RETENTION, dbName: string = requireActive()): number {
  const autos = listBackups(dbName).filter((b) => b.kind === "auto");
  if (autos.length <= keep) return 0;
  const toDelete = autos.slice(keep);
  for (const b of toDelete) {
    try { fs.unlinkSync(path.join(backupsDir(dbName), b.filename)); } catch {}
  }
  return toDelete.length;
}

/** Path of a backup of the active inventory. */
export function backupPath(filename: string): string {
  if (!isSafeFilename(filename)) throw new Error("invalid filename");
  return path.join(backupsDir(requireActive()), filename);
}

const MAX_RESTORE_DB_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB uncompressed

/** Throws unless `file` is a readable, intact SQLite DB that looks like this app's schema. */
export function verifyInventoryDb(file: string): void {
  const header = Buffer.alloc(16);
  const fd = fs.openSync(file, "r");
  try { fs.readSync(fd, header, 0, 16, 0); } finally { fs.closeSync(fd); }
  if (header.toString("latin1") !== "SQLite format 3\0") {
    throw new Error("Not a SQLite database.");
  }
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    const check = db.pragma("quick_check", { simple: true });
    if (check !== "ok") throw new Error(`Database failed integrity check: ${String(check)}`);
    const tables = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name),
    );
    for (const t of ["users", "assets", "_prisma_migrations"]) {
      if (!tables.has(t)) throw new Error(`Database is missing the "${t}" table — not a Contents Report database.`);
    }
  } finally {
    db.close();
  }
}

/**
 * Restore the ACTIVE inventory from a backup zip (DB only — uploads untouched).
 *
 * 1. Validates the zip's app.db (size cap, SQLite header, quick_check, schema).
 * 2. Takes a pre-restore safety snapshot of the live DB.
 * 3. Closes the Prisma connection, then atomically renames the new file over
 *    the live one and clears WAL/SHM. The next query reopens it.
 * Callers should purge cached page data afterwards (purgeInventoryCaches).
 */
export async function stageRestore(zipBuffer: Buffer): Promise<{ dbBytes: number }> {
  const zip = new AdmZip(zipBuffer);
  const dbEntry = zip.getEntry("app.db");
  if (!dbEntry) throw new Error("Backup is missing app.db — not a valid backup.");
  if (dbEntry.header.size > MAX_RESTORE_DB_BYTES) throw new Error("Backup app.db is too large.");

  const dbName = requireActive();
  const target = dbFilePath(dbName);
  const staged = `${target}.restore-${process.pid}-${Date.now()}`;
  const bytes = dbEntry.getData();
  fs.writeFileSync(staged, bytes);
  try {
    try { verifyInventoryDb(staged); } catch (err) {
      throw new Error(`Backup app.db is invalid: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (fs.existsSync(target)) await writeBackupZip(dbName, "pre-restore");

    // Release the live connection before swapping the file.
    await resetPrismaClient();
    for (const ext of ["-shm", "-wal"]) {
      const p = target + ext;
      if (fs.existsSync(p)) { try { fs.unlinkSync(p); } catch {} }
    }
    fs.renameSync(staged, target); // atomic on the same filesystem
  } catch (err) {
    try { fs.rmSync(staged, { force: true }); } catch {}
    throw err;
  }
  return { dbBytes: bytes.length };
}
