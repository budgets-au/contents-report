import { NextResponse } from "next/server";
import { resolveSession } from "@/lib/share-context";
import { isAdminUser } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/app-settings";
import { IDENTIFY_MODELS, RRP_MODELS } from "@/lib/ai-model-options";
import { rateLimit } from "@/lib/rate-limit";
import { getAnthropicKeyStatus, setAnthropicApiKey, checkAnthropicKey } from "@/lib/anthropic";

const VALID_IDENTIFY_MODELS = IDENTIFY_MODELS.map((m) => m.value);
const VALID_RRP_MODELS      = RRP_MODELS.map((m) => m.value);

export async function GET() {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(resolved.userId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [settings, anthropicKey] = await Promise.all([getAppSettings(), getAnthropicKeyStatus()]);
  return NextResponse.json({ ...settings, anthropicKey });
}

export async function PATCH(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(resolved.userId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (!await rateLimit(`admin-settings:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const { identifyModel, rrpModel, rrpEnabled, promptCachingEnabled, anthropicApiKey } = body;

  // Anthropic API key: string = set (verified first), null = remove. Write-only:
  // the key is never returned — responses carry only anthropicKey status.
  let keyWarning: string | undefined;
  if (anthropicApiKey !== undefined) {
    if (anthropicApiKey === null) {
      await setAnthropicApiKey(null);
    } else {
      const key = typeof anthropicApiKey === "string" ? anthropicApiKey.trim() : "";
      if (!key || key.length > 300 || /\s/.test(key)) {
        return NextResponse.json({ error: "Enter a valid Anthropic API key." }, { status: 400 });
      }
      const check = await checkAnthropicKey(key);
      if (check === "invalid") {
        return NextResponse.json({ error: "Anthropic rejected this API key." }, { status: 400 });
      }
      if (check === "unknown") keyWarning = "Saved, but the key couldn't be verified (Anthropic API unreachable).";
      await setAnthropicApiKey(key);
    }
  }

  if (identifyModel !== undefined && !VALID_IDENTIFY_MODELS.includes(identifyModel)) {
    return NextResponse.json({ error: "Invalid identify model" }, { status: 400 });
  }
  if (rrpModel !== undefined && !VALID_RRP_MODELS.includes(rrpModel)) {
    return NextResponse.json({ error: "Invalid RRP model" }, { status: 400 });
  }
  if (rrpEnabled !== undefined && typeof rrpEnabled !== "boolean") {
    return NextResponse.json({ error: "rrpEnabled must be a boolean" }, { status: 400 });
  }
  if (promptCachingEnabled !== undefined && typeof promptCachingEnabled !== "boolean") {
    return NextResponse.json({ error: "promptCachingEnabled must be a boolean" }, { status: 400 });
  }

  const updated = await prisma.appSettings.upsert({
    where:  { id: "singleton" },
    update: {
      ...(identifyModel         !== undefined ? { identifyModel }         : {}),
      ...(rrpModel              !== undefined ? { rrpModel }              : {}),
      ...(rrpEnabled            !== undefined ? { rrpEnabled }            : {}),
      ...(promptCachingEnabled  !== undefined ? { promptCachingEnabled }  : {}),
    },
    create: {
      id: "singleton",
      identifyModel:        identifyModel        ?? "claude-haiku-4-5-20251001",
      rrpModel:             rrpModel             ?? "claude-sonnet-4-6",
      rrpEnabled:           rrpEnabled           ?? true,
      promptCachingEnabled: promptCachingEnabled ?? false,
    },
    omit: { anthropicApiKeyEnc: true },
  });

  return NextResponse.json({ ...updated, anthropicKey: await getAnthropicKeyStatus(), ...(keyWarning ? { warning: keyWarning } : {}) });
}
