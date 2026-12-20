import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

// Encrypts small secrets (e.g. the Anthropic API key) before they are stored in
// the database, so they aren't readable in plain text in the SQLite file or in
// downloaded backups. The key is derived from AUTH_SECRET: if AUTH_SECRET
// changes (or a backup is restored on another install), stored secrets can no
// longer be decrypted and must be re-entered.
//
// Format: "v1:<iv b64>:<auth tag b64>:<ciphertext b64>" (AES-256-GCM).

function key(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required to encrypt stored secrets");
  return createHash("sha256").update(`contents-report:settings-secret:v1:${secret}`).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), ct.toString("base64")].join(":");
}

/** Returns the plaintext, or null if the value is malformed or can't be decrypted (e.g. AUTH_SECRET changed). */
export function decryptSecret(stored: string): string | null {
  const [v, ivB64, tagB64, ctB64] = stored.split(":");
  if (v !== "v1" || !ivB64 || !tagB64 || !ctB64) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
