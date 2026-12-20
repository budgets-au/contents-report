import { prisma } from "@/lib/prisma";
export { IDENTIFY_MODELS, RRP_MODELS } from "@/lib/ai-model-options";
export type { IdentifyModel, RrpModel } from "@/lib/ai-model-options";

const DEFAULTS = {
  identifyModel:        "claude-haiku-4-5-20251001",
  rrpModel:             "claude-sonnet-4-6",
  rrpEnabled:           true,
  promptCachingEnabled: false,
};

// Never includes the encrypted API key — that is read only via src/lib/anthropic.ts,
// so pages/routes can pass these settings around without leaking it.
export function getAppSettings() {
  return prisma.appSettings.upsert({
    where:  { id: "singleton" },
    update: {},
    create: { id: "singleton", ...DEFAULTS },
    omit:   { anthropicApiKeyEnc: true },
  });
}
