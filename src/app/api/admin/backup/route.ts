import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { createBackup, listBackups, pruneBackups, DEFAULT_RETENTION } from "@/lib/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function gate() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isAdminUser(session.user.id))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

// List stored backups.
export async function GET() {
  const denied = await gate();
  if (denied) return denied;
  return NextResponse.json({ backups: listBackups(), retention: DEFAULT_RETENTION });
}

// Create a manual backup now.
export async function POST() {
  const denied = await gate();
  if (denied) return denied;
  try {
    const info = await createBackup("manual");
    pruneBackups(); // keep auto-backups bounded (manual are never pruned)
    return NextResponse.json(info, { status: 201 });
  } catch (err) {
    console.error("[backup] create failed:", err);
    return NextResponse.json({ error: "Backup failed." }, { status: 500 });
  }
}
