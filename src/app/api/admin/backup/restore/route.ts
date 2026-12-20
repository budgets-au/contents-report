import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { resetPrismaClient } from "@/lib/prisma";
import { isAdminUser } from "@/lib/admin";
import { stageRestore } from "@/lib/backup";
import { migrateDb, purgeInventoryCaches } from "@/lib/db-admin";
import { invalidateAnthropicCache } from "@/lib/anthropic";
import { getActiveDbName, getActiveDbPath } from "@/lib/db-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Restore the DB from an uploaded backup zip (DB only). Swaps the database in place.
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isAdminUser(session.user.id))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  if (form.get("confirm") !== "RESTORE") return NextResponse.json({ error: "Type RESTORE to confirm." }, { status: 400 });
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No backup file provided." }, { status: 400 });

  try {
    purgeInventoryCaches([getActiveDbPath()]);
    await stageRestore(Buffer.from(await file.arrayBuffer()));
    // An older backup may predate recent schema changes: bring it up to date.
    const restored = getActiveDbName();
    if (restored) { await migrateDb(restored); await resetPrismaClient(); }
  } catch (err) {
    console.error("[backup] upload restore failed:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Restore failed." }, { status: 500 });
  }
  const active = getActiveDbPath();
  // Users before and after can differ; purge both sets' cached pages.
  purgeInventoryCaches([active]);
  invalidateAnthropicCache();
  return NextResponse.json({ ok: true, message: "Restore applied." });
}
