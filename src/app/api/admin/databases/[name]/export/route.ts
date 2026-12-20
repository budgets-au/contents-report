import { NextResponse } from "next/server";
import * as fs from "fs";
import * as path from "path";
import { Readable } from "stream";
import { requireAdmin } from "@/lib/admin-gate";
import { isValidDbFileName } from "@/lib/db-config";
import { exportInventory, InventoryError } from "@/lib/db-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Download an inventory as a zip: database snapshot + the uploads it references.
export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const gate = await requireAdmin("inventory-export", 30);
  if ("response" in gate) return gate.response;
  if (!isValidDbFileName(params.name)) return NextResponse.json({ error: "Invalid workspace." }, { status: 400 });

  let zipPath: string;
  try {
    zipPath = await exportInventory(params.name);
  } catch (err) {
    if (err instanceof InventoryError) return NextResponse.json({ error: err.message }, { status: 404 });
    console.error("[inventory] export failed:", err);
    return NextResponse.json({ error: "Export failed." }, { status: 500 });
  }
  const size = fs.statSync(zipPath).size;
  const stream = fs.createReadStream(zipPath);
  const cleanup = () => fs.rm(path.dirname(zipPath), { recursive: true, force: true }, () => {});
  stream.on("close", cleanup);
  stream.on("error", cleanup);
  return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Length": String(size),
      "Content-Disposition": `attachment; filename="${path.basename(zipPath)}"`,
    },
  });
}
