// Client-safe constants — no server-side imports
export const IDENTIFY_MODELS = [
  { value: "claude-haiku-4-5-20251001", label: "Haiku 4.5", description: "Fastest · cheapest · recommended" },
  { value: "claude-sonnet-4-6",        label: "Sonnet 4.6", description: "Balanced quality and cost" },
  { value: "claude-opus-4-6",          label: "Opus 4.6",   description: "Most capable · most expensive" },
] as const;

export const RRP_MODELS = [
  { value: "claude-sonnet-4-6", label: "Sonnet 4.6", description: "Balanced quality and cost · recommended" },
  { value: "claude-opus-4-6",   label: "Opus 4.6",   description: "Most capable · most expensive" },
] as const;

export type IdentifyModel = typeof IDENTIFY_MODELS[number]["value"];
export type RrpModel      = typeof RRP_MODELS[number]["value"];

// Pricing per 1M tokens (USD) — update when Anthropic changes rates
export type ModelPricing = {
  inputPer1M: number;
  cacheWritePer1M: number;
  cacheReadPer1M: number;
  outputPer1M: number;
};

export const MODEL_PRICING: Record<string, ModelPricing> = {
  "claude-haiku-4-5-20251001": { inputPer1M: 0.80,  cacheWritePer1M: 1.00,  cacheReadPer1M: 0.08, outputPer1M: 4.00  },
  "claude-sonnet-4-6":         { inputPer1M: 3.00,  cacheWritePer1M: 3.75,  cacheReadPer1M: 0.30, outputPer1M: 15.00 },
  "claude-opus-4-6":           { inputPer1M: 15.00, cacheWritePer1M: 18.75, cacheReadPer1M: 1.50, outputPer1M: 75.00 },
};

export function getModelPricing(modelId: string): ModelPricing {
  return MODEL_PRICING[modelId] ?? MODEL_PRICING["claude-sonnet-4-6"];
}

/** Compute the USD cost of a single call given token counts and model pricing. */
export function estimateCallCost(
  input: number,
  output: number,
  cacheWrite: number,
  cacheRead: number,
  pricing: ModelPricing,
): number {
  return (
    input      * pricing.inputPer1M +
    output     * pricing.outputPer1M +
    cacheWrite * pricing.cacheWritePer1M +
    cacheRead  * pricing.cacheReadPer1M
  ) / 1_000_000;
}
