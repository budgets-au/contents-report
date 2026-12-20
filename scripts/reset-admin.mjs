/**
 * Locked out? Reset an admin password from the command line.
 *
 *   docker exec -it contents-report reset-admin              # list accounts
 *   docker exec -it contents-report reset-admin <username>   # reset (or create) an admin
 *
 * Options:
 *   --password <pw>      use this password instead of generating one
 *   --workspace <x.db>   act on this workspace instead of the active one
 *                        (--inventory is accepted as an alias)
 *
 * Resetting an existing account sets a new password, makes it an admin and
 * signs out its existing sessions. An unknown username is created as a new
 * admin. Outside Docker: `npm run reset-admin -- <username>`.
 */
import { randomInt } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";
import { DB_FILE_RE, dataDir, listDbFiles, resolveActiveDb } from "./lib/active-db.mjs";

// Rules for NEW usernames (src/lib/asset-validators.ts validateUsername). Existing
// accounts can be reset whatever their username (older ones may be e-mail style).
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

function fail(msg) {
  console.error(`reset-admin: ${msg}`);
  process.exit(1);
}

// Same length rules as src/lib/password-validation.ts (no composition rules).
function passwordProblem(pwd, user) {
  if (pwd.length < 8) return "must be at least 8 characters";
  if (Buffer.byteLength(pwd, "utf8") > 72) return "is too long (72 characters at most)";
  if (user && pwd.toLowerCase() === user) return "must not be the username";
  return null;
}

// e.g. "Kp7d-wQ2m-Xr9a-Tz4e": unambiguous characters, ~90 bits.
function generatePassword() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  for (;;) {
    const groups = Array.from({ length: 4 }, () =>
      Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join(""));
    const pwd = groups.join("-");
    if (!passwordProblem(pwd)) return pwd;
  }
}

// ---- arguments ----
const args = process.argv.slice(2);
let username = null, password = null, inventory = null;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--password") password = args[++i] ?? fail("--password needs a value");
  else if (a === "--workspace" || a === "--inventory") inventory = args[++i] ?? fail(`${a} needs a value`);
  else if (a === "-h" || a === "--help") {
    console.log("usage: reset-admin [<username>] [--password <pw>] [--workspace <name.db>]");
    process.exit(0);
  } else if (a.startsWith("-")) fail(`unknown option ${a}`);
  else if (username === null) username = a.toLowerCase().trim();
  else fail("only one username");
}

const dbName = inventory ?? resolveActiveDb();
if (!dbName) fail("no workspace yet — open the app in a browser to complete setup.");
if (!DB_FILE_RE.test(dbName)) fail(`invalid workspace name "${dbName}" (expected e.g. home.db)`);
const file = path.join(dataDir, dbName);
if (!fs.existsSync(file)) fail(`workspace ${dbName} not found. Available: ${listDbFiles().join(", ") || "none"}`);

const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${file}` }) });

try {
  if (username === null) {
    const users = await prisma.user.findMany({
      select: { username: true, name: true, isAdmin: true },
      orderBy: { username: "asc" },
    });
    console.log(`Workspace: ${dbName}${inventory ? "" : " (active)"}    data: ${dataDir}`);
    for (const u of users) console.log(`  ${u.isAdmin ? "admin" : "     "}  ${u.username}${u.name ? `  (${u.name})` : ""}`);
    if (users.length === 0) console.log("  (no accounts)");
    const others = listDbFiles().filter((n) => n !== dbName);
    if (others.length) console.log(`Other workspaces: ${others.join(", ")}  (use --workspace)`);
    console.log("\nReset one with: reset-admin <username>");
    process.exit(0);
  }

  if (password !== null) {
    const problem = passwordProblem(password, username);
    if (problem) fail(`password ${problem}`);
  }
  const newPassword = password ?? generatePassword();
  const hash = await bcrypt.hash(newPassword, 13);

  const existing = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      // A generated password is temporary: they choose their own at sign-in.
      data: { password: hash, isAdmin: true, tokenVersion: { increment: 1 }, mustChangePassword: password === null },
    });
    console.log(`Reset "${username}" in ${dbName}: now an admin; existing sessions signed out.`);
  } else {
    if (!USERNAME_RE.test(username)) fail(`no account "${username}" in ${dbName}, and it isn't a valid new username (3–30 characters: letters, numbers, . _ -). Run reset-admin with no arguments to list accounts.`);
    await prisma.user.create({ data: { username, name: username, password: hash, isAdmin: true, mustChangePassword: password === null } });
    console.log(`Created admin "${username}" in ${dbName}.`);
  }
  if (password === null) console.log(`Temporary password: ${newPassword}\nSign in with it — you'll be asked to choose your own password straight away.`);
} finally {
  await prisma.$disconnect();
}
