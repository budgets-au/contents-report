/**
 * Password policy tests — run with: node --test src/__tests__/password.test.mjs
 * (Node ≥ 22.18 imports the TypeScript module directly via type stripping.)
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePassword, generatePassword } from "../lib/password-validation.ts";

test("8+ characters with no composition rules is accepted", () => {
  assert.equal(validatePassword("correct horse"), null);
  assert.equal(validatePassword("lowercaseonly"), null);
  assert.equal(validatePassword("kp7d-wq2m-xr9a"), null);
});

test("shorter than 8 characters is refused", () => {
  assert.match(validatePassword("short1!"), /at least 8/);
  assert.match(validatePassword(""), /at least 8/);
});

test("over 72 bytes (bcrypt's limit) is refused, counting bytes not characters", () => {
  assert.equal(validatePassword("abcdefgh".repeat(9)), null); // exactly 72 bytes
  assert.match(validatePassword("abcdefgh".repeat(9) + "x"), /too long/);
  assert.match(validatePassword("密码很安全".repeat(5)), /too long/); // 75 bytes, 25 characters
});

test("common passwords and repeated characters are refused, case-insensitively", () => {
  for (const p of ["password", "Password1", "12345678", "QWERTYUIOP", "aaaaaaaa", "contentsreport"]) {
    assert.match(validatePassword(p), /too common/, p);
  }
});

test("the username, or the username with a short suffix, is refused", () => {
  assert.match(validatePassword("samantha", { username: "samantha" }), /username/);
  assert.match(validatePassword("Samantha1", { username: "samantha" }), /username/);
  assert.equal(validatePassword("samantha likes boats", { username: "samantha" }), null);
  assert.equal(validatePassword("samantha", { username: "jo" }), null);
});

test("generated passwords pass the policy, have the expected shape and differ", () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const p = generatePassword();
    assert.match(p, /^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/);
    assert.equal(validatePassword(p), null);
    seen.add(p);
  }
  assert.equal(seen.size, 200);
});
