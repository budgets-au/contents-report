import { prisma } from "@/lib/prisma";

// Self-hosted: no billing and no quotas. These helpers only record
// informational AI-usage stats for the admin dashboard. Best-effort —
// callers invoke them with .catch(...).

/** Logs a per-call AI usage record. */
export async function logAiUsage(params: {
  userId: string;
  assetId?: string | null;
  feature: "IDENTIFY" | "RRP";
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens?: number;
  cacheReadTokens?: number;
  model: string;
  imageCount?: number;
}) {
  await prisma.aiUsageLog.create({
    data: {
      userId: params.userId,
      assetId: params.assetId ?? null,
      feature: params.feature,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      cacheCreationTokens: params.cacheCreationTokens ?? 0,
      cacheReadTokens: params.cacheReadTokens ?? 0,
      model: params.model,
      imageCount: params.imageCount ?? 0,
    },
  });
}

/** Records running monthly token totals (for admin stats), resetting at month rollover. */
export async function recordAiTokens(userId: string, inputTokens: number, outputTokens: number, cacheCreationTokens = 0, cacheReadTokens = 0) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiUsageResetAt: true },
  });
  const now = new Date();
  const resetAt = user?.aiUsageResetAt;
  const needsReset = !resetAt ||
    now.getFullYear() !== resetAt.getFullYear() ||
    now.getMonth() !== resetAt.getMonth();

  const totalInput = inputTokens + cacheCreationTokens + cacheReadTokens;
  const total = totalInput + outputTokens;
  await prisma.user.update({
    where: { id: userId },
    data: {
      inputTokensMonth:  needsReset ? totalInput   : { increment: totalInput },
      outputTokensMonth: needsReset ? outputTokens : { increment: outputTokens },
      aiUsageMonth:      needsReset ? total        : { increment: total },
      ...(needsReset ? { aiUsageResetAt: now } : {}),
    },
  });
}
