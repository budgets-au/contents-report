// Container start: apply Prisma migrations to the ACTIVE inventory database, if
// one exists. With none yet, do nothing — the app sends the first visitor to
// /setup, and new/opened inventories are migrated by the app itself.
import { execFileSync } from "child_process";
import * as path from "path";
import { dataDir, resolveActiveDb } from "./lib/active-db.mjs";

const active = resolveActiveDb();
if (!active) {
  console.error("[migrate] no workspace database yet — complete setup in the browser.");
  process.exit(0);
}
const file = path.join(dataDir, active);
console.error(`[migrate] applying migrations to ${active}...`);
execFileSync(path.join("node_modules", ".bin", "prisma"), ["migrate", "deploy"], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: `file:${file}` },
});
