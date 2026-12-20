import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-gate";
import { toDbFileName } from "@/lib/db-config";
import { importInventory, withInventoryLock, InventoryError } from "@/lib/db-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Import an inventory from a .db file or an export .zip (db + uploads).
export async function POST(req: Request) {
  const gate = await requireAdmin("inventory-import", 10);
  if ("response" in gate) return gate.response;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a .db or .zip file." }, { status: 400 });
  const rawName = form?.get("name");
  const base = typeof rawName === "string" && rawName.trim() ? rawName : file.name.replace(/(-export)?\.(db|zip)$/i, "");
  const dbName = toDbFileName(base);
  if (!dbName) return NextResponse.json({ error: "Enter a name with letters or numbers." }, { status: 400 });
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const result = await withInventoryLock(() => importInventory(buf, dbName));
    return NextResponse.json({ ok: true, name: dbName, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof InventoryError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[inventory] import failed:", err);
    return NextResponse.json({ error: "Import failed." }, { status: 500 });
  }
}
