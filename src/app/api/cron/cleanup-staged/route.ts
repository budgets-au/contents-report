import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { promises as fs } from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/cron/cleanup-staged
 *
 * Deletes orphaned staged uploads under public/uploads/staging/ that are older
 * than 24 hours and have not been promoted to an AssetImage record.
 *
 * Runs daily via the in-container scheduler (scripts/cron.mjs). Protected by
 * CRON_SECRET.
 */
const STAGING_ROOT = path.join(process.cwd(), "public", "uploads", "staging");

async function walk(dir: string): Promise<string[]> {
  let entries: import("fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return []; // staging dir doesn't exist yet
  }
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let deleted = 0;
  let skipped = 0;

  const allFiles = await walk(STAGING_ROOT);

  // Map absolute path → public URL (/uploads/staging/...)
  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const oldFiles: { abs: string; url: string }[] = [];
  for (const abs of allFiles) {
    const stat = await fs.stat(abs).catch(() => null);
    if (!stat || stat.mtimeMs >= cutoff) continue;
    const url = "/uploads/" + path.relative(uploadsRoot, abs).split(path.sep).join("/");
    oldFiles.push({ abs, url });
  }

  if (oldFiles.length > 0) {
    // Safety: keep any file that was actually promoted to an AssetImage
    const referenced = await prisma.assetImage.findMany({
      where: { url: { in: oldFiles.map((f) => f.url) } },
      select: { url: true },
    });
    const referencedSet = new Set(referenced.map((r) => r.url));

    for (const f of oldFiles) {
      if (referencedSet.has(f.url)) {
        skipped++;
        continue;
      }
      await fs.unlink(f.abs).catch(() => {});
      deleted++;
    }
  }

  console.error(`[cron/cleanup-staged] deleted=${deleted} skipped=${skipped} cutoff=${new Date(cutoff).toISOString()}`);
  return NextResponse.json({ deleted, skipped, cutoff: new Date(cutoff).toISOString() });
}
