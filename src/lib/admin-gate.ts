import { NextResponse } from "next/server";
import { resolveSession } from "@/lib/share-context";
import { isAdminUser } from "@/lib/admin";
import { rateLimit } from "@/lib/rate-limit";

/** Admin-only gate for route handlers. Returns the caller id, or a response to send. */
export async function requireAdmin(rateKey?: string, max = 30): Promise<{ callerId: string } | { response: NextResponse }> {
  const resolved = await resolveSession();
  if (!resolved) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!await isAdminUser(resolved.userId)) return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  if (rateKey && !await rateLimit(`${rateKey}:${resolved.callerId}`, max, 60 * 60 * 1000)) {
    return { response: NextResponse.json({ error: "Too many requests." }, { status: 429 }) };
  }
  return { callerId: resolved.callerId };
}
