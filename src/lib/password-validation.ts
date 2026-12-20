// Password policy (client-safe — no Node imports). Self-hosted, no email:
// length is what matters (NIST SP 800-63B), so there are no composition rules
// ("an uppercase letter, a number and a symbol"); instead very common
// passwords and the username itself are refused. Kept in step with
// scripts/reset-admin.mjs.

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt only uses the first 72 bytes; longer input would be silently truncated. */
export const PASSWORD_MAX_BYTES = 72;

// The most common passwords that pass the length check. Compared lowercased.
const COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword",
  "12345678", "123456789", "1234567890", "0123456789", "87654321", "11111111", "00000000",
  "12341234", "11223344", "123123123", "1q2w3e4r", "1qaz2wsx", "qwertyui", "qwerty123",
  "qwertyuiop", "asdfghjk", "asdfghjkl", "zxcvbnm1", "iloveyou", "sunshine", "princess",
  "football", "baseball", "superman", "trustno1", "welcome1", "welcome123", "letmein1",
  "abcd1234", "abc12345", "aa123456", "changeme", "changeme1", "administrator", "admin123",
  "admin1234", "adminadmin", "contents", "contentsreport", "inventory",
]);

export type PasswordProblem = "tooShort" | "tooLong" | "common" | "username";

/** Returns null if acceptable, or which rule failed (forms translate it: auth.passwordRules.*). */
export function passwordProblem(pwd: string, opts: { username?: string | null } = {}): PasswordProblem | null {
  if (typeof pwd !== "string" || pwd.length < PASSWORD_MIN_LENGTH) return "tooShort";
  if (new TextEncoder().encode(pwd).length > PASSWORD_MAX_BYTES) return "tooLong";
  const lower = pwd.toLowerCase();
  if (COMMON.has(lower) || /^(.)\1+$/.test(pwd)) return "common";
  const user = opts.username?.toLowerCase().trim();
  if (user && (lower === user || (lower.includes(user) && user.length >= 4 && pwd.length - user.length < 4))) return "username";
  return null;
}

const MESSAGES: Record<PasswordProblem, string> = {
  tooShort: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
  tooLong: "That password is too long (72 characters at most).",
  common: "That password is too common — choose another.",
  username: "Don't use your username as the password.",
};

/** Returns null if acceptable, or an English message (API responses). */
export function validatePassword(pwd: string, opts: { username?: string | null } = {}): string | null {
  const problem = passwordProblem(pwd, opts);
  return problem ? MESSAGES[problem] : null;
}

/**
 * A random temporary password like "kp7d-wq2m-xr9a" (~62 bits): lowercase
 * letters and digits without look-alikes, easy to read out or type on a phone.
 */
export function generatePassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(12);
  globalThis.crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return [0, 4, 8].map((i) => chars.slice(i, i + 4).join("")).join("-");
}
