/**
 * In-memory fixed-window rate limiter.
 *
 * The app runs as a single self-hosted container (one Node process), so a
 * process-local Map is sufficient. Counters reset on container restart.
 */

interface Entry { count: number; resetAt: number; }
const store = new Map<string, Entry>();

// Periodically drop expired windows so the map doesn't grow without bound.
const SWEEP_INTERVAL_MS = 10 * 60 * 1000;
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  store.forEach((entry, key) => {
    if (entry.resetAt < now) store.delete(key);
  });
}

/**
 * @returns true if the request is allowed, false if rate-limited.
 */
export async function rateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean> {
  const now = Date.now();
  sweep(now);
  const entry = store.get(key);
  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count++;
  return true;
}
