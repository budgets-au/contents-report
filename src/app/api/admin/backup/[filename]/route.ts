import { NextResponse } from "next/server";
import { createReadStream, promises as fs } from "fs";
import { Readable } from "stream";
import { auth } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { backupPath, deleteBackup } from "@/lib/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function gate() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isAdminUser(session.user.id))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

// Download a stored backup.
export async function GET(_req: Request, { params }: { params: { filename: string } }) {
  const denied = await gate();
  if (denied) return denied;
  let p: string;
  try { p = backupPath(params.filename); } catch { return NextResponse.json({ error: "Invalid filename" }, { status: 400 }); }
  if (!(await fs.stat(p).then(() => true).catch(() => false))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new Response(Readable.toWeb(createReadStream(p)) as unknown as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${params.filename}"`,
    },
  });
}

// Delete a stored backup.
export async function DELETE(_req: Request, { params }: { params: { filename: string } }) {
  const denied = await gate();
  if (denied) return denied;
  try {
    deleteBackup(params.filename);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
