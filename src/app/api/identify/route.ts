import { NextResponse } from "next/server";
import { getAnthropicClient, AI_NOT_CONFIGURED } from "@/lib/anthropic";
import { rateLimit } from "@/lib/rate-limit";
import { recordAiTokens, logAiUsage } from "@/lib/ai-usage";
import { buildIdentifyCacheKey, getCachedResult, setCachedResult } from "@/lib/ai-cache";
import { resolveSession } from "@/lib/share-context";
import { readLocalUpload } from "@/lib/upload";
import { CURRENCY_MARKET } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/app-settings";


// Display names that match the app's category system
const VALID_CATEGORIES = ["Electronics", "Appliances", "Furniture", "Clothing", "Jewellery", "Tools", "Sports & Outdoors", "Collectibles", "Other"] as const;
const VALID_CONDITIONS = ["EXCELLENT", "GOOD", "FAIR", "POOR"] as const;

export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Each call can be a paid vision request (up to 5 images) — cap per user.
  if (!await rateLimit(`identify:${resolved.callerId}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many identification requests. Try again later." }, { status: 429 });
  }
  const client = await getAnthropicClient();
  if (!client) return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });

  const [userPrefs, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: resolved.userId }, select: { currency: true } }),
    getAppSettings(),
  ]);
  const currency = userPrefs?.currency ?? "AUD";
  const market = CURRENCY_MARKET[currency] ?? currency;

  // Parse body and build image list (needed for the cache key)
  let imageBase64: string | undefined;
  let mediaType: string = "image/jpeg";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let images: any[] | undefined;
  let assetId: string | undefined;

  try {
    ({ imageBase64, mediaType = "image/jpeg", images, assetId } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];

  type ImageEntry =
    | { type: "base64"; base64: string; mediaType: string }
    | { type: "url"; url: string };

  // Normalise to array — accept {base64, mediaType} or {url} items, or legacy single imageBase64
  const imageList: ImageEntry[] = [];
  if (Array.isArray(images) && images.length > 0) {
    for (const img of images.slice(0, 5)) {
      if (typeof img.url === "string" && img.url.startsWith("/uploads/")) {
        // Local staged file — Anthropic can't fetch a local path, so read it
        // from disk and inline as base64. resolveUploadPath guards traversal.
        const local = await readLocalUpload(img.url);
        if (!local) continue; // skip missing/unsafe paths silently
        imageList.push({ type: "base64", base64: local.base64, mediaType: local.mediaType });
      } else if (typeof img.base64 === "string" && allowedTypes.includes(img.mediaType)) {
        imageList.push({ type: "base64", base64: img.base64, mediaType: img.mediaType });
      }
    }
  } else if (typeof imageBase64 === "string") {
    imageList.push({ type: "base64", base64: imageBase64, mediaType: allowedTypes.includes(mediaType) ? mediaType : "image/jpeg" });
  }

  if (imageList.length === 0) {
    return NextResponse.json({ error: "Image data required." }, { status: 400 });
  }

  // Cache check — on hit, return immediately without calling the API
  const cacheKey = buildIdentifyCacheKey(imageList, currency);
  const cached = await getCachedResult(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const systemPrompt = `You are an expert item identification assistant. Analyze the provided photo and identify the item.
Return ONLY a valid JSON object with these exact fields (omit any field you are not confident about):
{
  "name": "concise item name e.g. Samsung 65 QLED TV",
  "brand": "brand/manufacturer e.g. Samsung",
  "model": "model number/name e.g. QN65Q80C",
  "category": "one of: Electronics, Appliances, Furniture, Clothing, Jewellery, Tools, Sports & Outdoors, Collectibles, Other",
  "condition": "one of: EXCELLENT, GOOD, FAIR, POOR",
  "description": "brief description of the item including key features",
  "serialNumber": "serial number if visible on the item",
  "confidence": 0.95,
  "rrp": 1299.00
}
"confidence" is a number 0–1 representing how confident you are in the identification. "rrp" is the approximate retail price in ${currency} when new, using ${market} market pricing (omit if unknown or very uncertain).
Return ONLY the JSON, no markdown, no explanation.`;

    const message = await client.messages.create({
      model: settings.identifyModel,
      max_tokens: 1024,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      system: settings.promptCachingEnabled ? [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }] as any : systemPrompt,
      messages: [
        {
          role: "user",
          content: [
            ...imageList.map((img) => ({
              type: "image" as const,
              source: img.type === "url"
                ? { type: "url" as const, url: img.url }
                : {
                    type: "base64" as const,
                    media_type: img.mediaType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
                    data: img.base64,
                  },
            })),
            {
              type: "text" as const,
              text: `Please identify this item using all ${imageList.length} provided photo${imageList.length > 1 ? "s" : ""} and return the JSON data.`,
            },
          ],
        },
      ],
    }, settings.promptCachingEnabled ? { headers: { "anthropic-beta": "prompt-caching-2024-07-31" } } : {});

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cacheCreationTokens = (message.usage as any).cache_creation_input_tokens ?? 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cacheReadTokens = (message.usage as any).cache_read_input_tokens ?? 0;
    recordAiTokens(resolved.userId, message.usage.input_tokens, message.usage.output_tokens, cacheCreationTokens, cacheReadTokens).catch((err) => console.error("recordAiTokens failed", err));
    logAiUsage({ userId: resolved.userId, assetId: typeof assetId === "string" ? assetId : null, feature: "IDENTIFY", inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens, cacheCreationTokens, cacheReadTokens, model: settings.identifyModel, imageCount: imageList.length }).catch((err) => console.error("logAiUsage failed", err));

    const textBlock = message.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      return NextResponse.json({ error: "No response from AI." }, { status: 500 });
    }

    let parsed: Record<string, unknown>;
    try {
      // Strip any markdown code blocks if present
      const cleaned = textBlock.text.replace(/^```(?:json)?\n?|\n?```$/g, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: "Could not parse AI response." }, { status: 500 });
    }

    // Sanitize and validate the parsed data
    const result: Record<string, unknown> = {};

    if (typeof parsed.name === "string") result.name = parsed.name.slice(0, 200);
    if (typeof parsed.brand === "string") result.brand = parsed.brand.slice(0, 100);
    if (typeof parsed.model === "string") result.model = parsed.model.slice(0, 100);
    if (typeof parsed.description === "string") result.description = parsed.description.slice(0, 5000);

    // Validate condition
    if (typeof parsed.condition === "string" && VALID_CONDITIONS.includes(parsed.condition as typeof VALID_CONDITIONS[number])) {
      result.condition = parsed.condition;
    }

    if (typeof parsed.category === "string" && VALID_CATEGORIES.includes(parsed.category as typeof VALID_CATEGORIES[number])) {
      result.category = parsed.category;
    }
    if (typeof parsed.serialNumber === "string") result.serialNumber = parsed.serialNumber.slice(0, 100);

    if (typeof parsed.confidence === "number" && parsed.confidence >= 0 && parsed.confidence <= 1) {
      result.confidence = parsed.confidence;
    }
    if (typeof parsed.rrp === "number" && parsed.rrp > 0 && parsed.rrp < 10_000_000) {
      result.rrp = Math.round(parsed.rrp * 100) / 100;
    }

    const responsePayload = {
      identified: { ...result, rrpIsEstimate: true },
      tokensUsed: { input: message.usage.input_tokens, output: message.usage.output_tokens, cacheCreation: cacheCreationTokens, cacheRead: cacheReadTokens },
    };
    setCachedResult(cacheKey, "IDENTIFY", responsePayload).catch((err) => console.error("setCachedResult failed (identify)", err));
    return NextResponse.json(responsePayload);
  } catch {
    return NextResponse.json({ error: "Identification failed. Please try again." }, { status: 500 });
  }
}
