import { createHash, timingSafeEqual } from "crypto";

/**
 * True if the request carries `Authorization: Bearer <CRON_SECRET>`.
 * Rejects when CRON_SECRET is unset/empty. Compares SHA-256 digests with
 * timingSafeEqual so the check doesn't leak the secret via response timing.
 */
export function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}
