import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminUser } from "@/lib/admin";
import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicApiKey } from "@/lib/anthropic";

type Check = { name: string; status: "ok" | "error" | "unconfigured"; message: string };

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const checks: Check[] = [];

  // Database
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.push({ name: "Database", status: "ok", message: "Connected" });
  } catch {
    checks.push({ name: "Database", status: "error", message: "Connection failed" });
  }

  // Anthropic AI — make a real test call so the user can verify the new key
  const key = (await getAnthropicApiKey()) ?? "";
  if (!key) {
    checks.push({ name: "Anthropic AI", status: "unconfigured", message: "No API key — add one in Admin → AI Models" });
  } else {
    try {
      const client = new Anthropic({ apiKey: key, timeout: 8_000 });
      await client.messages.create({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1,
        messages: [{ role: "user", content: "hi" }],
      });
      checks.push({ name: "Anthropic AI", status: "ok", message: "Connected" });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isAuth = msg.includes("401") || msg.toLowerCase().includes("auth") || msg.toLowerCase().includes("invalid");
      checks.push({ name: "Anthropic AI", status: "error", message: isAuth ? "Invalid API key" : "Connection failed" });
    }
  }

  // Local file storage — verify the uploads directory is writable
  try {
    const { promises: fs } = await import("fs");
    const path = await import("path");
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.access(uploadsDir, (await import("fs")).constants.W_OK);
    checks.push({ name: "File Storage", status: "ok", message: "Writable (local volume)" });
  } catch {
    checks.push({ name: "File Storage", status: "error", message: "uploads directory not writable" });
  }

  return NextResponse.json(checks);
}
