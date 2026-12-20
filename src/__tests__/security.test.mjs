/**
 * Security tests — run with: node --test src/__tests__/security.test.mjs
 * (Node ≥ 22.18 imports the TypeScript module directly via type stripping.)
 *
 * Tests the real validateCsrfOrigin: a same-origin check against the request's
 * own Host / X-Forwarded-Host — no configured URL required.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { validateCsrfOrigin } from "../lib/csrf.ts";

function makeReq(headers = {}) {
  const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return { headers: { get: (name) => h[name.toLowerCase()] ?? null } };
}

delete process.env.NEXTAUTH_URL;
delete process.env.AUTH_URL;

test("same-origin request (Origin matches Host) is allowed", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "192.168.1.5:3000", origin: "http://192.168.1.5:3000" })), true);
});

test("cross-site Origin is blocked", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "contents.example.com", origin: "https://evil.com" })), false);
});

test("port is part of the origin", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "nas.local:3000", origin: "http://nas.local:4000" })), false);
});

test("behind a proxy: Origin matches X-Forwarded-Host", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "app:3000", "x-forwarded-host": "contents.example.com", origin: "https://contents.example.com" })), true);
});

test("no Origin: Referer is checked instead", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "contents.example.com", referer: "https://contents.example.com/assets" })), true);
  assert.equal(validateCsrfOrigin(makeReq({ host: "contents.example.com", referer: "https://evil.com/x" })), false);
});

test("no Origin and no Referer is allowed (server-to-server)", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "contents.example.com" })), true);
});

test("opaque 'null' origin and malformed referer are blocked", () => {
  assert.equal(validateCsrfOrigin(makeReq({ host: "a.example", origin: "null" })), false);
  assert.equal(validateCsrfOrigin(makeReq({ host: "a.example", referer: "not-a-url" })), false);
});

test("NEXTAUTH_URL, when set, is an extra allowed origin (Host-rewriting proxy)", () => {
  process.env.NEXTAUTH_URL = "https://contents.example.com";
  try {
    assert.equal(validateCsrfOrigin(makeReq({ host: "127.0.0.1:3000", origin: "https://contents.example.com" })), true);
    assert.equal(validateCsrfOrigin(makeReq({ host: "127.0.0.1:3000", origin: "https://evil.com" })), false);
  } finally {
    delete process.env.NEXTAUTH_URL;
  }
});
