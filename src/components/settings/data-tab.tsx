"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Download } from "lucide-react";

// ─── Component ────────────────────────────────────────────────────────────────

export function DataTab() {
  const t = useTranslations("settings");
  const [inclImages, setInclImages] = useState(true);
  const [inclFinancial, setInclFinancial] = useState(true);

  // Build the export URL based on checked options
  const exportUrl = (() => {
    const parts: string[] = [];
    if (inclImages) parts.push("images");
    if (inclFinancial) parts.push("financial");
    return parts.length > 0
      ? `/api/assets/export?include=${parts.join(",")}`
      : "/api/assets/export";
  })();

  return (
    <div className="space-y-6">
      {/* ── Export ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            {t("data.title")}
          </CardTitle>
          <CardDescription>
            {t("data.description")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("data.includeColumns")}</p>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500"
                checked={inclImages}
                onChange={(e) => setInclImages(e.target.checked)}
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                {t("data.images")} <span className="text-gray-500 dark:text-gray-400">{t("data.imagesHelp")}</span>
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500"
                checked={inclFinancial}
                onChange={(e) => setInclFinancial(e.target.checked)}
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                {t("data.financialData")} <span className="text-gray-500 dark:text-gray-400">{t("data.financialHelp")}</span>
              </span>
            </label>
          </div>

          <a
            href={exportUrl}
            download
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-md transition-colors"
          >
            <Download className="w-4 h-4" />
            {inclImages ? t("data.downloadZip") : t("data.downloadCsv")}
          </a>

          <p className="text-xs text-gray-500 dark:text-gray-400">
            {inclImages ? t("data.zipHelp") : t("data.csvHelp")}
          </p>
        </CardContent>
      </Card>

    </div>
  );
}
