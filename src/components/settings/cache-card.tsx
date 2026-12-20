"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarChart2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { estimateCallCost, type ModelPricing } from "@/lib/ai-model-options";

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

interface CacheCardProps {
  cacheByFeature: { feature: string; entries: number; hits: number }[];
  expiredCount: number;
  callsByFeature: { feature: string; avgInput: number; avgOutput: number; avgCacheCreation: number; avgCacheRead: number; totalCacheRead: number; totalCacheCreation: number }[];
  identifyPricing: ModelPricing;
  rrpPricing: ModelPricing;
}

export function CacheCard({ cacheByFeature, expiredCount, callsByFeature, identifyPricing, rrpPricing }: CacheCardProps) {
  const t = useTranslations("admin.cache");
  const tFeature = useTranslations("admin.features");
  const [purging, setPurging] = useState(false);
  const [purgeResult, setPurgeResult] = useState<number | null>(null);

  async function purgeExpired() {
    setPurging(true);
    try {
      const res = await fetch("/api/admin/ai-cache", { method: "DELETE" });
      const data = await res.json();
      setPurgeResult(data.deleted ?? 0);
    } catch { /* ignore */ } finally {
      setPurging(false);
    }
  }

  function pricingForFeature(feature: string): ModelPricing {
    return feature === "IDENTIFY" ? identifyPricing : rrpPricing;
  }

  const avgCostByFeature: Record<string, number> = {};
  for (const row of callsByFeature) {
    const p = pricingForFeature(row.feature);
    avgCostByFeature[row.feature] = estimateCallCost(row.avgInput, row.avgOutput, row.avgCacheCreation, row.avgCacheRead, p);
  }

  const totalEntries = cacheByFeature.reduce((s, r) => s + r.entries, 0);
  const totalHits = cacheByFeature.reduce((s, r) => s + r.hits, 0);
  const totalSaved = cacheByFeature.reduce((s, r) => s + r.hits * (avgCostByFeature[r.feature] ?? 0), 0);

  // Prompt cache savings: cache reads billed at discount vs full input rate, minus write overhead
  const promptCacheSavings = callsByFeature.reduce((sum, r) => {
    const p = pricingForFeature(r.feature);
    const gross = (r.totalCacheRead * (p.inputPer1M - p.cacheReadPer1M)) / 1_000_000;
    const overhead = (r.totalCacheCreation * (p.cacheWritePer1M - p.inputPer1M)) / 1_000_000;
    return sum + gross - overhead;
  }, 0);
  const totalCacheReadTokens = callsByFeature.reduce((s, r) => s + r.totalCacheRead, 0);
  const totalCacheCreateTokens = callsByFeature.reduce((s, r) => s + r.totalCacheCreation, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4" /> {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">

        {/* Prompt cache section — always shown */}
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">{t("promptCache")}</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("cacheWrites")}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{fmtTokens(totalCacheCreateTokens)}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{t("tokens")}</p>
            </div>
            <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("cacheReads")}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{fmtTokens(totalCacheReadTokens)}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{t("tokens")}</p>
            </div>
            <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("netSaved")}</p>
              <p className={`text-xl font-bold ${promptCacheSavings > 0 ? "text-green-600 dark:text-green-400" : "text-gray-900 dark:text-white"}`}>
                ~${Math.max(0, promptCacheSavings).toFixed(2)}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{t("vsFullRate")}</p>
            </div>
          </div>
        </div>

        {/* Result cache section */}
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">{t("resultCache")}</p>
          {totalEntries === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-500 py-2">{t("empty")}</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("entries")}</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{totalEntries}</p>
                </div>
                <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("hits")}</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{totalHits}</p>
                </div>
                <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("estSaved")}</p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">~${totalSaved.toFixed(2)}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700 text-start">
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400">{t("colFeature")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colEntries")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colHits")}</th>
                      <th className="py-2 font-medium text-gray-500 dark:text-gray-400 text-end">{t("estSaved")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cacheByFeature.map((row) => (
                      <tr key={row.feature} className="border-b border-gray-100 dark:border-gray-800">
                        <td className="py-2 pe-4">
                          <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-md ${row.feature === "IDENTIFY" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"}`}>
                            {row.feature === "IDENTIFY" ? tFeature("identify") : tFeature("researchPrice")}
                          </span>
                        </td>
                        <td className="py-2 pe-4 text-end text-gray-700 dark:text-gray-300">{row.entries}</td>
                        <td className="py-2 pe-4 text-end font-medium text-gray-900 dark:text-white">{row.hits}</td>
                        <td className="py-2 text-end text-green-600 dark:text-green-400">
                          ~${(row.hits * (avgCostByFeature[row.feature] ?? 0)).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-gray-100 dark:border-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {expiredCount > 0 ? t("expiredPending", { count: expiredCount }) : t("noExpired")}
          </p>
          <button
            onClick={purgeExpired}
            disabled={purging || expiredCount === 0}
            className="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {purging ? t("purging") : purgeResult !== null ? t("purged", { count: purgeResult }) : t("purge")}
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
