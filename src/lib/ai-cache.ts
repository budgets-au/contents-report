import { prisma } from "@/lib/prisma";
import { createHash } from "crypto";
import type { Prisma } from "@prisma/client";

const TTL_MS = {
  IDENTIFY: 30 * 24 * 60 * 60 * 1000, // 30 days
  RRP: 7 * 24 * 60 * 60 * 1000,       //  7 days
};

type ImageEntry =
  | { type: "url"; url: string }
  | { type: "base64"; base64: string; mediaType: string };

export function buildIdentifyCacheKey(
  imageList: ImageEntry[],
  currency: string
): string {
  const imageHashes = imageList
    .map((img) =>
      img.type === "url"
        ? img.url
        : createHash("sha256").update(img.base64).digest("hex")
    )
    .sort()
    .join(",");
  return createHash("sha256")
    .update(`identify:${imageHashes}:item:${currency}`)
    .digest("hex");
}

export function buildRrpCacheKey(descriptor: string, currency: string): string {
  return createHash("sha256")
    .update(`rrp:${descriptor.trim().toLowerCase()}:${currency}`)
    .digest("hex");
}

export async function getCachedResult(
  cacheKey: string
): Promise<Record<string, unknown> | null> {
  const entry = await prisma.aiResultCache.findUnique({
    where: { cacheKey },
    select: { id: true, result: true, expiresAt: true },
  });
  if (!entry || entry.expiresAt < new Date()) return null;
  prisma.aiResultCache
    .update({
      where: { id: entry.id },
      data: { hitCount: { increment: 1 }, lastHitAt: new Date() },
    })
    .catch(() => {});
  return entry.result as Record<string, unknown>;
}

export async function setCachedResult(
  cacheKey: string,
  feature: "IDENTIFY" | "RRP",
  result: Record<string, unknown>
): Promise<void> {
  const expiresAt = new Date(Date.now() + TTL_MS[feature]);
  const jsonResult = result as Prisma.InputJsonValue;
  await prisma.aiResultCache.upsert({
    where: { cacheKey },
    create: { cacheKey, feature, result: jsonResult, expiresAt },
    update: { result: jsonResult, expiresAt },
  });
}
