import { NextResponse } from "next/server";
import * as fs from "fs";
import bcrypt from "bcryptjs";
import { prisma, resetPrismaClient } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { dbFilePath, getActiveDbName, setActiveDbName, toDbFileName } from "@/lib/db-config";
import { createInventory, withInventoryLock, InventoryError } from "@/lib/db-admin";
import { normalizeUsername, validateUsername } from "@/lib/asset-validators";
import { validatePassword } from "@/lib/password-validation";
import { isValidLocale } from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// First-run setup: only possible while no inventory exists. Creates the first
// inventory database and its admin account. Whoever completes it first becomes
// admin (by design for self-hosting — finish setup before exposing the port).
export async function POST(req: Request) {
  if (!await rateLimit("setup", 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  if (getActiveDbName()) return NextResponse.json({ error: "Setup has already been completed." }, { status: 409 });
  const body = await req.json().catch(() => ({}));
  const inventoryName = typeof body.inventoryName === "string" ? body.inventoryName.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  const language = typeof body.language === "string" && isValidLocale(body.language) ? body.language : undefined;
  const usernameError = validateUsername(body.username);
  if (usernameError) return NextResponse.json({ error: usernameError, field: "username" }, { status: 400 });
  const pwdError = validatePassword(typeof body.password === "string" ? body.password : "", { username: body.username });
  if (pwdError) return NextResponse.json({ error: pwdError, field: "password" }, { status: 400 });
  const dbName = toDbFileName(inventoryName || "home");
  if (!dbName) return NextResponse.json({ error: "Use letters or numbers in the workspace name.", field: "inventoryName" }, { status: 400 });

  try {
    await withInventoryLock(async () => {
      if (getActiveDbName()) throw new InventoryError("Setup has already been completed.");
      if (fs.existsSync(dbFilePath(dbName))) {
        throw new InventoryError("A database with that name already exists in the data folder. Choose another name.");
      }
      await createInventory(dbName, null);
      setActiveDbName(dbName);
      await resetPrismaClient();
      try {
        await prisma.user.create({
          data: {
            username: normalizeUsername(body.username),
            name: name || null,
            password: await bcrypt.hash(body.password, 13),
            isAdmin: true,
            ...(language ? { language } : {}),
          },
        });
      } catch (err) {
        // Roll back so setup can be retried.
        setActiveDbName(null);
        await resetPrismaClient();
        try { fs.unlinkSync(dbFilePath(dbName)); } catch {}
        throw err;
      }
    });
  } catch (err) {
    if (err instanceof InventoryError) {
      const status = err.message.startsWith("Setup has already") ? 409 : 400;
      return NextResponse.json({ error: err.message }, { status });
    }
    console.error("[setup] failed:", err);
    return NextResponse.json({ error: "Setup failed — see server logs." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, inventory: dbName });
}
