"use client";

import { useState, useEffect } from "react";
import { Globe, Sparkles, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

function useAiPriceEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    setEnabled(localStorage.getItem("pref_show_ai_price_search") === "1");
  }, []);
  return enabled;
}

/** Inline Globe/Sparkles provenance icon next to the price — hidden when pref is off. */
export function AiProvenanceIcon({ rrpIsEstimate, priceLocked }: { rrpIsEstimate: boolean | null | undefined; priceLocked: boolean }) {
  const enabled = useAiPriceEnabled();
  if (!enabled || priceLocked || rrpIsEstimate == null) return null;
  if (rrpIsEstimate === false) return <Globe className="w-3 h-3 text-blue-500 dark:text-blue-400" />;
  return <Sparkles className="w-3 h-3 text-violet-500 dark:text-violet-400" />;
}

/** Violet "Price sources" panel — hidden when pref is off or no data. */
export function AiPriceSourcesPanel({ rrpNote, rrpSources }: { rrpNote: string | null | undefined; rrpSources: { url: string; title: string }[] | null | undefined }) {
  const t = useTranslations("assets");
  const enabled = useAiPriceEnabled();
  const sources = rrpSources ?? [];
  if (!enabled || (!rrpNote && sources.length === 0)) return null;
  return (
    <div className="rounded-lg bg-violet-50 dark:bg-violet-950/40 border border-violet-100 dark:border-violet-900 px-3 py-2.5 text-xs space-y-2">
      <p className="font-medium text-violet-700 dark:text-violet-300 flex items-center gap-1">
        <Sparkles className="w-3 h-3" />
        {t("form.priceSources")}
      </p>
      {rrpNote && <p className="text-violet-800 dark:text-violet-300">{rrpNote}</p>}
      {sources.map((s) => (
        <a
          key={s.url}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-1 text-blue-600 dark:text-blue-400 underline underline-offset-2 break-all"
        >
          <ExternalLink className="w-3 h-3 flex-shrink-0 mt-0.5" />
          {s.title || s.url}
        </a>
      ))}
    </div>
  );
}

/** Globe + Sparkles provenance legend items — hidden when pref is off. */
export function AiProvenanceLegend() {
  const t = useTranslations("assets");
  const enabled = useAiPriceEnabled();
  if (!enabled) return null;
  return (
    <>
      <span className="flex items-center gap-1">
        <Globe className="w-3 h-3 text-blue-500 dark:text-blue-400" /> {t("detail.provenanceAiResearched")}
      </span>
      <span className="flex items-center gap-1">
        <Sparkles className="w-3 h-3 text-violet-500 dark:text-violet-400" /> {t("detail.provenanceAiEstimate")}
      </span>
    </>
  );
}
