// In-container scheduler — replaces Vercel Cron.
// Runs alongside the Next.js server and hits the local cron endpoints on a
// schedule, authenticating with CRON_SECRET. Schedules are in UTC to match the
// original vercel.json timings.
import cron from "node-cron";

const PORT = process.env.PORT || "3000";
const BASE = `http://127.0.0.1:${PORT}`;
const SECRET = process.env.CRON_SECRET;

if (!SECRET) {
  console.error("[cron] CRON_SECRET is not set — scheduler disabled.");
  process.exit(0);
}

async function hit(path) {
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { authorization: `Bearer ${SECRET}` },
    });
    const body = await res.text();
    console.error(`[cron] ${path} -> ${res.status} ${body.slice(0, 200)}`);
  } catch (err) {
    console.error(`[cron] ${path} failed:`, err instanceof Error ? err.message : err);
  }
}

const opts = { timezone: "UTC" };

// Daily 02:00 UTC — automatic DB backup + retention pruning
cron.schedule("0 2 * * *", () => hit("/api/cron/backup"), opts);

// Daily 03:00 UTC — remove orphaned staged uploads older than 24h
cron.schedule("0 3 * * *", () => hit("/api/cron/cleanup-staged"), opts);

console.error("[cron] scheduler started (backup 02:00 UTC, cleanup-staged 03:00 UTC)");
