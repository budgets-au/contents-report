import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/secrets";

// The Anthropic API key is set by an admin in Admin → AI Models and stored
// encrypted in AppSettings. ANTHROPIC_API_KEY in the environment is still
// honoured as a fallback (older installs). This module is the ONLY place that
// reads AppSettings.anthropicApiKeyEnc.

export type ApiKeySource = "settings" | "env" | null;
export interface ApiKeyStatus {
  configured: boolean;
  source: ApiKeySource;
  last4: string | null;
  /** True when a stored key exists but can't be decrypted (AUTH_SECRET changed). */
  undecryptable: boolean;
}

export const AI_NOT_CONFIGURED = "AI features are not configured. An admin can add an Anthropic API key in Admin → AI Models.";

// Single-container process: cache the resolved key and drop it on change.
let cached: { key: string | null; source: ApiKeySource; undecryptable: boolean } | null = null;
let client: { key: string; instance: Anthropic } | null = null;

async function resolveKey() {
  if (cached) return cached;
  const row = await prisma.appSettings.findUnique({ where: { id: "singleton" }, select: { anthropicApiKeyEnc: true } });
  let undecryptable = false;
  if (row?.anthropicApiKeyEnc) {
    const key = decryptSecret(row.anthropicApiKeyEnc);
    if (key) return (cached = { key, source: "settings", undecryptable: false });
    undecryptable = true;
    console.error("[anthropic] stored API key could not be decrypted (AUTH_SECRET changed?) — re-enter it in Admin → AI Models");
  }
  const env = process.env.ANTHROPIC_API_KEY?.trim();
  if (env) return (cached = { key: env, source: "env", undecryptable });
  return (cached = { key: null, source: null, undecryptable });
}

/** Forget the cached key/client (e.g. after switching inventory — settings are per database). */
export function invalidateAnthropicCache(): void {
  cached = null;
  client = null;
}

/** The effective API key (settings first, then env), or null. Server-only. */
export async function getAnthropicApiKey(): Promise<string | null> {
  return (await resolveKey()).key;
}

/** Shared client for the effective key, or null when no key is configured. */
export async function getAnthropicClient(): Promise<Anthropic | null> {
  const { key } = await resolveKey();
  if (!key) return null;
  if (!client || client.key !== key) client = { key, instance: new Anthropic({ apiKey: key, timeout: 30_000 }) };
  return client.instance;
}

/** Safe-to-display status for the admin UI — never includes the key itself. */
export async function getAnthropicKeyStatus(): Promise<ApiKeyStatus> {
  const { key, source, undecryptable } = await resolveKey();
  return { configured: !!key, source, last4: key ? key.slice(-4) : null, undecryptable };
}

/** Store (or, with null, remove) the key in settings. Caller must enforce admin. */
export async function setAnthropicApiKey(key: string | null): Promise<void> {
  const anthropicApiKeyEnc = key ? encryptSecret(key) : null;
  await prisma.appSettings.upsert({
    where: { id: "singleton" },
    update: { anthropicApiKeyEnc },
    create: { id: "singleton", anthropicApiKeyEnc },
  });
  cached = null;
  client = null;
}

/**
 * Ask Anthropic whether a key is valid (lists models, no tokens used).
 * "invalid" = rejected (401/403); "unknown" = couldn't reach the API.
 */
export async function checkAnthropicKey(key: string): Promise<"valid" | "invalid" | "unknown"> {
  try {
    const res = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) return "valid";
    if (res.status === 401 || res.status === 403) return "invalid";
    return "unknown";
  } catch {
    return "unknown";
  }
}
