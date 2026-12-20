import { NextResponse } from "next/server";
import { resolveSession } from "@/lib/share-context";
import { isAdminUser } from "@/lib/admin";
import { IDENTIFY_MODELS, RRP_MODELS, MODEL_PRICING } from "@/lib/ai-model-options";
import { getAnthropicApiKey } from "@/lib/anthropic";

const ALL_MODELS = [
  ...IDENTIFY_MODELS.map((m) => ({ ...m, usedFor: "identify" as const })),
  ...RRP_MODELS
    .filter((m) => !IDENTIFY_MODELS.some((im) => im.value === m.value))
    .map((m) => ({ ...m, usedFor: "rrp" as const })),
];

export async function GET() {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(resolved.userId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Attempt to fetch live model list from Anthropic to confirm availability
  let anthropicModels: string[] | null = null;
  const apiKey = await getAnthropicApiKey();
  if (apiKey) try {
    const res = await fetch("https://api.anthropic.com/v1/models?limit=100", {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      next: { revalidate: 0 },
    });
    if (res.ok) {
      const data = await res.json();
      anthropicModels = (data.data as { id: string }[]).map((m) => m.id);
    }
  } catch {
    // API unavailable — return static data with available: null
  }

  const models = ALL_MODELS.map((m) => ({
    id: m.value,
    label: m.label,
    pricing: MODEL_PRICING[m.value] ?? null,
    available: anthropicModels === null ? null : anthropicModels.includes(m.value),
  }));

  return NextResponse.json({ models, lastChecked: anthropicModels !== null ? new Date().toISOString() : null });
}
