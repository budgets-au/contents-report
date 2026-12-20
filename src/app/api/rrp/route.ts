import { NextResponse } from "next/server";
import { resolveSession } from "@/lib/share-context";
import { rateLimit } from "@/lib/rate-limit";
import { recordAiTokens, logAiUsage } from "@/lib/ai-usage";
import { buildRrpCacheKey, getCachedResult, setCachedResult } from "@/lib/ai-cache";
import { getAnthropicClient, AI_NOT_CONFIGURED } from "@/lib/anthropic";
import { CURRENCY_MARKET } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/app-settings";


// Scan backward from the end to find the last complete JSON object.
// Safer than a greedy regex: /\{[\s\S]*\}/ captures from the FIRST { to the LAST },
// which breaks when Claude includes prose like "searching for {product}" before the JSON.
function extractLastJson(text: string): Record<string, unknown> {
  let depth = 0, end = -1, start = -1;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === "}" && end === -1) { depth = 1; end = i; }
    else if (text[i] === "}") depth++;
    else if (text[i] === "{") { depth--; if (depth === 0) { start = i; break; } }
  }
  if (start === -1 || end === -1) throw new Error("No JSON object found");
  return JSON.parse(text.slice(start, end + 1));
}

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [userPrefs, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: resolved.userId }, select: { currency: true } }),
    getAppSettings(),
  ]);

  if (!settings.rrpEnabled) {
    return NextResponse.json({ error: "AI Price Search is disabled." }, { status: 403 });
  }

  const currency = userPrefs?.currency ?? "AUD";
  const market = CURRENCY_MARKET[currency] ?? currency;

  // Parse body early so we can check cache before rate limit + API call
  let name: string | undefined, brand: string | undefined, model: string | undefined;
  let category: string | undefined, assetId: string | undefined;
  try {
    ({ name, brand, model, category, assetId } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!name && !brand && !model) {
    return NextResponse.json({ error: "At least one of name, brand, or model is required." }, { status: 400 });
  }

  // Truncate inputs before prompt interpolation — prevents oversized payloads and
  // limits the surface area for prompt injection via crafted field values.
  const safeName      = typeof name        === "string" ? name.slice(0, 200)        : undefined;
  const safeBrand     = typeof brand       === "string" ? brand.slice(0, 100)       : undefined;
  const safeModel     = typeof model       === "string" ? model.slice(0, 100)       : undefined;
  const safeCategory  = typeof category    === "string" ? category.slice(0, 100)    : undefined;

  const descriptor = [safeBrand, safeModel, safeName].filter(Boolean).join(" ").trim();

  // Cache check — bypasses rate limit and API call on hit
  const cacheKey = buildRrpCacheKey(descriptor, currency);
  const cached = await getCachedResult(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  // Per-hour cap to bound Anthropic API spend from repeated price searches.
  if (!await rateLimit(`rrp:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many RRP requests. Try again later." }, { status: 429 });
  }
  const client = await getAnthropicClient();
  if (!client) return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });

  try {
    const rrpSystemPrompt = `You are a product pricing expert. Search the web for the current RRP (Recommended Retail Price) in ${currency} for the described item when new, using ${market} market pricing.
Return ONLY a valid JSON object:
{
  "rrp": 1299.00,
  "confidence": 0.95,
  "note": "Based on current Apple Store AU pricing for MacBook Pro 14-inch M3",
  "sources": [
    { "url": "https://www.apple.com/au/shop/buy-mac/macbook-pro", "title": "MacBook Pro — Apple (AU)" }
  ]
}
"confidence" is 0–1. sources must be real URLs from your web search. Include 1–3 sources. If no reliable sources found, return sources: [].
If you genuinely cannot determine the price, return { "rrp": null, "confidence": 0, "sources": [] }.
Return ONLY the JSON, no markdown.`;

    const message = await client.messages.create({
      model: settings.rrpModel,
      max_tokens: 4096,
      /* eslint-disable @typescript-eslint/no-explicit-any */
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }] as any,
      system: settings.promptCachingEnabled
        ? [{ type: "text", text: rrpSystemPrompt, cache_control: { type: "ephemeral" } }] as any
        : rrpSystemPrompt,
      /* eslint-enable @typescript-eslint/no-explicit-any */
      messages: [
        {
          role: "user",
          content: `Search for the current RRP in ${currency} for: ${descriptor}${safeCategory ? ` (category: ${safeCategory})` : ""}`,
        },
      ],
    }, settings.promptCachingEnabled ? { headers: { "anthropic-beta": "prompt-caching-2024-07-31" } } : {});

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cacheCreationTokens = (message.usage as any).cache_creation_input_tokens ?? 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cacheReadTokens = (message.usage as any).cache_read_input_tokens ?? 0;
    recordAiTokens(resolved.userId, message.usage.input_tokens, message.usage.output_tokens, cacheCreationTokens, cacheReadTokens).catch((err) => console.error("recordAiTokens failed", err));
    logAiUsage({ userId: resolved.userId, assetId: typeof assetId === "string" ? assetId : null, feature: "RRP", inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens, cacheCreationTokens, cacheReadTokens, model: settings.rrpModel }).catch((err) => console.error("logAiUsage failed", err));

    const textBlock = message.content.filter((b) => b.type === "text").at(-1);
    if (!textBlock || textBlock.type !== "text") {
      return NextResponse.json({ error: "No response from AI." }, { status: 500 });
    }

    let parsed: { rrp?: number | null; confidence?: number; note?: string; sources?: { url: string; title: string }[] };
    try {
      parsed = extractLastJson(textBlock.text) as typeof parsed;
    } catch {
      return NextResponse.json({ error: "Could not parse AI response." }, { status: 500 });
    }

    if (!parsed.rrp || typeof parsed.rrp !== "number" || parsed.rrp <= 0) {
      return NextResponse.json({ error: "Could not determine RRP for this item." }, { status: 422 });
    }

    // Validate source URLs returned by the AI before passing to the client.
    // The AI uses web_search, so sources should always be public https URLs.
    // Strip any that are malformed, non-https, or internal network addresses.
    const rawSources = Array.isArray(parsed.sources) ? parsed.sources : [];
    const safeSources = rawSources.filter((s) => {
      if (typeof s?.url !== "string" || typeof s?.title !== "string") return false;
      try {
        const p = new URL(s.url);
        if (p.protocol !== "https:") return false;
        const h = p.hostname;
        if (h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0") return false;
        if (/^10\.|^172\.(1[6-9]|2\d|3[01])\.|^192\.168\./.test(h)) return false;
        return true;
      } catch { return false; }
    });

    const responsePayload = {
      rrp: Math.round(parsed.rrp * 100) / 100,
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0,
      note: typeof parsed.note === "string" ? parsed.note : undefined,
      sources: safeSources,
      tokensUsed: { input: message.usage.input_tokens, output: message.usage.output_tokens, cacheCreation: cacheCreationTokens, cacheRead: cacheReadTokens },
    };
    setCachedResult(cacheKey, "RRP", responsePayload).catch((err) => console.error("setCachedResult failed (rrp)", err));
    return NextResponse.json(responsePayload);
  } catch {
    return NextResponse.json({ error: "RRP lookup failed. Please try again." }, { status: 500 });
  }
}
