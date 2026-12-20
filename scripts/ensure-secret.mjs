// Prints the AUTH_SECRET to use (to stdout, no newline) so nobody has to
// configure one. Run by docker-entrypoint.sh and the npm dev/start scripts:
//
//   AUTH_SECRET="$(node scripts/ensure-secret.mjs)"
//
// Resolution:
//   1. AUTH_SECRET from the environment, or from ./.env (existing installs) —
//      used as-is, and saved to the data folder if no secret file exists yet,
//      so the variable can be dropped later without changing the secret.
//   2. <data>/.auth-secret (created on a previous start).
//   3. Otherwise a new random secret is generated and saved there (mode 0600).
//
// The secret signs sessions and encrypts stored secrets (the Anthropic API key),
// so it must stay stable. It is NOT included in backups or inventory exports.
import { randomBytes } from "crypto";
import * as fs from "fs";
import * as path from "path";

const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
const file = path.join(dataDir, ".auth-secret");

function fromDotEnv() {
  try {
    const m = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8").match(/^\s*AUTH_SECRET\s*=\s*(.*)\s*$/m);
    if (!m) return "";
    return m[1].trim().replace(/^(['"])(.*)\1$/, "$2");
  } catch {
    return "";
  }
}

function readFile() {
  try { return fs.readFileSync(file, "utf8").trim(); } catch { return ""; }
}

function save(secret) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(file, secret, { mode: 0o600, flag: "wx" });
}

const configured = (process.env.AUTH_SECRET || "").trim() || fromDotEnv();
let secret = readFile();

if (configured) {
  if (!secret) {
    try { save(configured); console.error("[secret] saved the configured AUTH_SECRET to the data folder — the variable is now optional."); }
    catch (err) { console.error("[secret] could not save AUTH_SECRET:", err.message); }
  } else if (secret !== configured) {
    console.error("[secret] AUTH_SECRET differs from the saved one — using the configured value.");
  }
  secret = configured;
} else if (!secret) {
  secret = randomBytes(48).toString("base64url");
  save(secret);
  console.error("[secret] generated a new AUTH_SECRET and saved it to the data folder.");
}

process.stdout.write(secret);
