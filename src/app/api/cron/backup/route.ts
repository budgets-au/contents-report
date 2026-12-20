import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { createBackup, pruneBackups } from "@/lib/backup";
import { listDbFiles } from "@/lib/db-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/cron/backup — automatic daily DB backup + retention pruning.
 * Runs via the in-container scheduler (scripts/cron.mjs). Protected by CRON_SECRET.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Back up every inventory, not just the active one.
  const results: { inventory: string; ok: boolean; filename?: string; pruned?: number }[] = [];
  for (const { name } of listDbFiles()) {
    try {
      const info = await createBackup("auto", name);
      results.push({ inventory: name, ok: true, filename: info.filename, pruned: pruneBackups(undefined, name) });
    } catch (err) {
      console.error(`[cron/backup] ${name} failed:`, err);
      results.push({ inventory: name, ok: false });
    }
  }
  const failed = results.some((r) => !r.ok);
  return NextResponse.json({ ok: !failed, results }, { status: failed ? 500 : 200 });
}
