"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarChart2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { estimateCallCost, type ModelPricing } from "@/lib/ai-model-options";

function fmtTokens(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return n.toFixed(0);
}

interface AiCallAnalysisCardProps {
  callsByFeature: { feature: string; count: number; avgInput: number; avgOutput: number; avgImages: number; avgCacheCreation: number; avgCacheRead: number; totalInput: number; totalOutput: number; totalCacheCreation: number; totalCacheRead: number }[];
  totalUsers: number;
  identifyPricing: ModelPricing;
  rrpPricing: ModelPricing;
}

export function AiCallAnalysisCard({ callsByFeature: initialCallsByFeature, totalUsers, identifyPricing, rrpPricing }: AiCallAnalysisCardProps) {
  const t = useTranslations("admin.aiCalls");
  const tFeature = useTranslations("admin.features");
  const [callsByFeature, setCallsByFeature] = useState(initialCallsByFeature);
  const [resetting, setResetting] = useState(false);
  const [resetResult, setResetResult] = useState<number | null>(null);

  async function resetLogs() {
    setResetting(true);
    try {
      const res = await fetch("/api/admin/ai-usage", { method: "DELETE" });
      const data = await res.json();
      setResetResult(data.deleted ?? 0);
      setCallsByFeature([]);
    } catch { /* ignore */ } finally {
      setResetting(false);
    }
  }

  function pricingForFeature(feature: string): ModelPricing {
    return feature === "IDENTIFY" ? identifyPricing : rrpPricing;
  }

  const totalCalls = callsByFeature.reduce((sum, r) => sum + r.count, 0);
  const avgCallsPerUser = totalUsers > 0 ? (totalCalls / totalUsers).toFixed(1) : "—";
  const totalEstCost = callsByFeature.reduce((sum, r) => {
    const pricing = pricingForFeature(r.feature);
    return sum + r.count * estimateCallCost(r.avgInput, r.avgOutput, r.avgCacheCreation, r.avgCacheRead, pricing);
  }, 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4" /> {t("title")}
            </CardTitle>
            <CardDescription>{t("description")}</CardDescription>
          </div>
          <button
            onClick={resetLogs}
            disabled={resetting || callsByFeature.length === 0}
            className="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {resetting ? t("resetting") : resetResult !== null ? t("resetDone", { count: resetResult }) : t("reset")}
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {callsByFeature.length > 0 ? (
          <>
            {/* Summary stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("totalCalls")}</p>
                <p className="text-xl font-bold text-gray-900 dark:text-white">{totalCalls.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("totalUsers")}</p>
                <p className="text-xl font-bold text-gray-900 dark:text-white">{totalUsers.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("avgCallsPerUser")}</p>
                <p className="text-xl font-bold text-gray-900 dark:text-white">{avgCallsPerUser}</p>
              </div>
              <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-4 py-3">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t("estTotalCost")}</p>
                <p className="text-xl font-bold text-gray-900 dark:text-white">~${totalEstCost.toFixed(2)}</p>
              </div>
            </div>

            {/* Per-feature breakdown */}
            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">{t("byFeature")}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700 text-start">
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400">{t("colCalls")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colAvgIn")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colAvgOut")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colAvgTotal")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end hidden sm:table-cell">{t("colAvgImages")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end hidden md:table-cell">{t("colCacheWrite")}</th>
                      <th className="py-2 pe-4 font-medium text-gray-500 dark:text-gray-400 text-end hidden md:table-cell">{t("colCacheRead")}</th>
                      <th className="py-2 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colCostPerCall")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {callsByFeature.map((row) => {
                      const pricing = pricingForFeature(row.feature);
                      const costPerCall = estimateCallCost(row.avgInput, row.avgOutput, row.avgCacheCreation, row.avgCacheRead, pricing);
                      return (
                        <tr key={row.feature} className="border-b border-gray-100 dark:border-gray-800">
                          <td className="py-2 pe-4 text-gray-500 dark:text-gray-400 text-xs">
                            {row.feature === "IDENTIFY" ? tFeature("identify") : tFeature("researchPrice")} · {row.count}
                          </td>
                          <td className="py-2 pe-4 text-end text-gray-700 dark:text-gray-300">{fmtTokens(row.avgInput)}</td>
                          <td className="py-2 pe-4 text-end text-gray-700 dark:text-gray-300">{fmtTokens(row.avgOutput)}</td>
                          <td className="py-2 pe-4 text-end font-medium text-gray-900 dark:text-white">{fmtTokens(row.avgInput + row.avgOutput + row.avgCacheCreation + row.avgCacheRead)}</td>
                          <td className="py-2 pe-4 text-end text-gray-500 dark:text-gray-400 hidden sm:table-cell">
                            {row.feature === "IDENTIFY" ? row.avgImages.toFixed(1) : "—"}
                          </td>
                          <td className="py-2 pe-4 text-end text-gray-500 dark:text-gray-400 hidden md:table-cell">
                            {row.avgCacheCreation > 0 ? fmtTokens(row.avgCacheCreation) : "—"}
                          </td>
                          <td className="py-2 pe-4 text-end text-gray-500 dark:text-gray-400 hidden md:table-cell">
                            {row.avgCacheRead > 0 ? fmtTokens(row.avgCacheRead) : "—"}
                          </td>
                          <td className="py-2 text-end text-gray-700 dark:text-gray-300">
                            ~${costPerCall.toFixed(3)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4">{t("empty")}</p>
        )}
      </CardContent>
    </Card>
  );
}
