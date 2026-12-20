import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import { auth } from "@/lib/auth";
import { resetPrismaClient } from "@/lib/prisma";
import { isAdminUser } from "@/lib/admin";
import { backupPath, stageRestore } from "@/lib/backup";
import { migrateDb, purgeInventoryCaches } from "@/lib/db-admin";
import { invalidateAnthropicCache } from "@/lib/anthropic";
import { getActiveDbName, getActiveDbPath } from "@/lib/db-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Restore the DB from a stored backup (DB only). Swaps the database in place.
export async function POST(req: Request, { params }: { params: { filename: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isAdminUser(session.user.id))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "RESTORE") return NextResponse.json({ error: "Type RESTORE to confirm." }, { status: 400 });

  let p: string;
  try { p = backupPath(params.filename); } catch { return NextResponse.json({ error: "Invalid filename" }, { status: 400 }); }
  const buf = await fs.readFile(p).catch(() => null);
  if (!buf) return NextResponse.json({ error: "Backup not found." }, { status: 404 });

  try {
    purgeInventoryCaches([getActiveDbPath()]);
    await stageRestore(buf);
    // An older backup may predate recent schema changes: bring it up to date.
    const restored = getActiveDbName();
    if (restored) { await migrateDb(restored); await resetPrismaClient(); }
  } catch (err) {
    console.error("[backup] restore failed:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Restore failed." }, { status: 500 });
  }
  const active = getActiveDbPath();
  // Users before and after can differ; purge both sets' cached pages.
  purgeInventoryCaches([active]);
  invalidateAnthropicCache();
  return NextResponse.json({ ok: true, message: "Restore applied." });
}
