import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-gate";
import { listDbFiles, toDbFileName } from "@/lib/db-config";
import { createInventory, inventoryStats, switchInventory, withInventoryLock, InventoryError } from "@/lib/db-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// List inventories (database files in the data folder).
export async function GET() {
  const gate = await requireAdmin();
  if ("response" in gate) return gate.response;
  const inventories = listDbFiles().map((f) => ({ ...f, stats: inventoryStats(f.name) }));
  return NextResponse.json({ inventories });
}

// Create a new inventory; optionally switch to it.
export async function POST(req: Request) {
  const gate = await requireAdmin("inventory-create", 20);
  if ("response" in gate) return gate.response;
  const body = await req.json().catch(() => ({}));
  const dbName = typeof body.name === "string" ? toDbFileName(body.name) : null;
  if (!dbName) return NextResponse.json({ error: "Enter a name with letters or numbers." }, { status: 400 });
  try {
    const result = await withInventoryLock(async () => {
      await createInventory(dbName, gate.callerId);
      return body.switchTo === true ? switchInventory(dbName, gate.callerId) : null;
    });
    return NextResponse.json({ ok: true, name: dbName, switched: !!result, stillSignedIn: result?.stillSignedIn ?? true }, { status: 201 });
  } catch (err) {
    if (err instanceof InventoryError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[inventory] create failed:", err);
    return NextResponse.json({ error: "Could not create workspace." }, { status: 500 });
  }
}
