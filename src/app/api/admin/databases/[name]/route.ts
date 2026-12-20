import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-gate";
import { isValidDbFileName, dbLabel } from "@/lib/db-config";
import { deleteInventory, withInventoryLock, InventoryError } from "@/lib/db-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Delete an inactive inventory. Body must repeat its name to confirm.
export async function DELETE(req: Request, { params }: { params: { name: string } }) {
  const gate = await requireAdmin("inventory-delete", 20);
  if ("response" in gate) return gate.response;
  if (!isValidDbFileName(params.name)) return NextResponse.json({ error: "Invalid workspace." }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  // Either the display name ("Beach House") or the file name ("beach-house").
  const typed = typeof body.confirm === "string" ? body.confirm.trim() : "";
  if (typed !== dbLabel(params.name) && typed !== params.name.replace(/\.db$/, "")) {
    return NextResponse.json({ error: "Type the workspace name to confirm." }, { status: 400 });
  }
  try {
    await withInventoryLock(async () => deleteInventory(params.name));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof InventoryError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[inventory] delete failed:", err);
    return NextResponse.json({ error: "Could not delete workspace." }, { status: 500 });
  }
}
