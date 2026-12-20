import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-gate";
import { getActiveDbName, isValidDbFileName } from "@/lib/db-config";
import { switchInventory, withInventoryLock, InventoryError } from "@/lib/db-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Switch the whole app to another inventory (affects every user).
export async function POST(_req: Request, { params }: { params: { name: string } }) {
  const gate = await requireAdmin("inventory-switch", 30);
  if ("response" in gate) return gate.response;
  if (!isValidDbFileName(params.name)) return NextResponse.json({ error: "Invalid workspace." }, { status: 400 });
  if (params.name === getActiveDbName()) return NextResponse.json({ ok: true, stillSignedIn: true });
  try {
    const result = await withInventoryLock(() => switchInventory(params.name, gate.callerId));
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof InventoryError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[inventory] switch failed:", err);
    return NextResponse.json({ error: "Could not open workspace." }, { status: 500 });
  }
}
