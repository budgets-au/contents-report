"use client";

import { useState, useEffect } from "react";
import { Loader2, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IDENTIFY_MODELS, RRP_MODELS, MODEL_PRICING } from "@/lib/ai-model-options";
import { AnthropicKeyCard, type AnthropicKeyStatus } from "@/components/admin/anthropic-key-card";

type Settings = { identifyModel: string; rrpModel: string; rrpEnabled: boolean; promptCachingEnabled: boolean };
type SettingsResponse = Settings & { anthropicKey: AnthropicKeyStatus };

type PricingRow = {
  id: string;
  label: string;
  pricing: { inputPer1M: number; cacheWritePer1M: number; cacheReadPer1M: number; outputPer1M: number } | null;
  available: boolean | null;
};

// All unique model IDs across both features
const ALL_MODEL_IDS = Array.from(new Set([...IDENTIFY_MODELS.map((m) => m.value), ...RRP_MODELS.map((m) => m.value)]));
const ALL_MODEL_LABELS = Object.fromEntries(
  [...IDENTIFY_MODELS, ...RRP_MODELS].map((m) => [m.value, m.label])
);

// Static pricing rows from constants (shown immediately, no fetch required)
const staticPricingRows: PricingRow[] = ALL_MODEL_IDS.map((id) => ({
  id,
  label: ALL_MODEL_LABELS[id] ?? id,
  pricing: MODEL_PRICING[id] ?? null,
  available: null,
}));

// Model descriptions come from ai-model-options in English; map them to message keys.
const DESC_KEYS: Record<string, "fastestRecommended" | "balanced" | "balancedRecommended" | "mostCapable"> = {
  "Fastest · cheapest · recommended": "fastestRecommended",
  "Balanced quality and cost": "balanced",
  "Balanced quality and cost · recommended": "balancedRecommended",
  "Most capable · most expensive": "mostCapable",
};

function fmt(n: number) {
  return `$${n % 1 === 0 ? n.toFixed(2) : n.toFixed(2)}`;
}

export function AiModelsTab() {
  const t = useTranslations("admin.models");
  const tFields = useTranslations("fields");
  const tAdmin = useTranslations("admin");
  const tAssets = useTranslations("assets");
  const tModels = useTranslations("settings.models");
  const tCommon = useTranslations("common");
  const desc = (d: string) => (DESC_KEYS[d] ? t(`desc.${DESC_KEYS[d]}`) : d);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState<Settings>({ identifyModel: "", rrpModel: "", rrpEnabled: true, promptCachingEnabled: false });
  const [togglingRrp, setTogglingRrp] = useState(false);
  const [togglingCaching, setTogglingCaching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [pricingRows, setPricingRows] = useState<PricingRow[]>(staticPricingRows);
  const [refreshing, setRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [keyStatus, setKeyStatus] = useState<AnthropicKeyStatus | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((data: SettingsResponse) => {
        setSettings(data);
        setKeyStatus(data.anthropicKey);
        setForm({ identifyModel: data.identifyModel, rrpModel: data.rrpModel, rrpEnabled: data.rrpEnabled, promptCachingEnabled: data.promptCachingEnabled });
      })
      .catch(() => setError(t("loadFailed")))
      .finally(() => setLoading(false));
  }, [t]); // t only changes with the language

  async function handleSave() {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? tCommon("saveFailed"));
      }
      const updated = await res.json() as Settings;
      setSettings(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function refreshPricing() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/ai-pricing");
      if (!res.ok) throw new Error("Failed to fetch pricing.");
      const data = await res.json() as { models: PricingRow[]; lastChecked: string | null };
      setPricingRows(data.models);
      setLastChecked(data.lastChecked);
    } catch {
      // Keep static data shown, just don't update availability
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleRrpEnabled() {
    if (!settings) return;
    const next = !form.rrpEnabled;
    setTogglingRrp(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rrpEnabled: next }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? tCommon("updateFailed")); }
      const updated = await res.json() as Settings;
      setSettings(updated);
      setForm((p) => ({ ...p, rrpEnabled: updated.rrpEnabled }));
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("updateFailed"));
    } finally {
      setTogglingRrp(false);
    }
  }

  async function toggleCachingEnabled() {
    if (!settings) return;
    const next = !form.promptCachingEnabled;
    setTogglingCaching(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptCachingEnabled: next }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? tCommon("updateFailed")); }
      const updated = await res.json() as Settings;
      setSettings(updated);
      setForm((p) => ({ ...p, promptCachingEnabled: updated.promptCachingEnabled }));
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("updateFailed"));
    } finally {
      setTogglingCaching(false);
    }
  }

  const isDirty = settings && (form.identifyModel !== settings.identifyModel || form.rrpModel !== settings.rrpModel);

  if (loading) {
    return <div className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> {tCommon("loading")}</div>;
  }

  return (
    <div className="space-y-6">
      {keyStatus && <AnthropicKeyCard initial={keyStatus} />}

      <div>
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">{tModels("title")}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("intro")}</p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="space-y-4 max-w-lg">
        <div className="space-y-1.5">
          <Label htmlFor="identifyModel">{t("identifyLabel")}</Label>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("identifyHelp")}</p>
          <Select value={form.identifyModel} onValueChange={(v) => setForm((p) => ({ ...p, identifyModel: v }))}>
            <SelectTrigger id="identifyModel" className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {IDENTIFY_MODELS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  <span className="font-medium">{m.label}</span>
                  <span className="ms-2 text-xs text-gray-400">{desc(m.description)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rrpModel">{t("rrpLabel")}</Label>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("rrpHelp")}</p>
          <Select value={form.rrpModel} onValueChange={(v) => setForm((p) => ({ ...p, rrpModel: v }))}>
            <SelectTrigger id="rrpModel" className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RRP_MODELS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  <span className="font-medium">{m.label}</span>
                  <span className="ms-2 text-xs text-gray-400">{desc(m.description)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving || !isDirty} className="min-w-[100px]">
          {saving ? <><Loader2 className="w-4 h-4 animate-spin me-1" /> {tCommon("saving")}</> : tCommon("save")}
        </Button>
        {saved && (
          <span className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400">
            <Check className="w-4 h-4" /> {tCommon("saved")}
          </span>
        )}
      </div>

      {/* Pricing table */}
      <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">{t("pricingTitle")}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t("pricingUnit")}{" "}
              {lastChecked
                ? t("availabilityChecked", { time: new Date(lastChecked).toLocaleTimeString() })
                : t("availabilityNotChecked")}
            </p>
          </div>
          <button
            onClick={refreshPricing}
            disabled={refreshing}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? tCommon("checking") : t("checkAvailability")}
          </button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 text-start">
                <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400">{tFields("model")}</th>
                <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colInput")}</th>
                <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end hidden sm:table-cell">{tAdmin("aiCalls.colCacheWrite")}</th>
                <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end hidden sm:table-cell">{tAdmin("aiCalls.colCacheRead")}</th>
                <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end">{t("colOutput")}</th>
                <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-center">{t("colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {pricingRows.map((row) => {
                const isIdentify = row.id === form.identifyModel;
                const isRrp = row.id === form.rrpModel;
                return (
                  <tr key={row.id} className={`border-b last:border-0 border-gray-100 dark:border-gray-800 ${isIdentify || isRrp ? "bg-blue-50/50 dark:bg-blue-950/20" : ""}`}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">{row.label}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{row.id}</p>
                      {(isIdentify || isRrp) && (
                        <div className="flex gap-1 mt-1">
                          {isIdentify && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">{tAdmin("features.identify")}</span>}
                          {isRrp && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">{t("badgePriceSearch")}</span>}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-end text-gray-700 dark:text-gray-300">{row.pricing ? fmt(row.pricing.inputPer1M) : "—"}</td>
                    <td className="px-4 py-3 text-end text-gray-700 dark:text-gray-300 hidden sm:table-cell">{row.pricing ? fmt(row.pricing.cacheWritePer1M) : "—"}</td>
                    <td className="px-4 py-3 text-end text-gray-700 dark:text-gray-300 hidden sm:table-cell">{row.pricing ? fmt(row.pricing.cacheReadPer1M) : "—"}</td>
                    <td className="px-4 py-3 text-end font-medium text-gray-900 dark:text-white">{row.pricing ? fmt(row.pricing.outputPer1M) : "—"}</td>
                    <td className="px-4 py-3 text-center">
                      {row.available === null
                        ? <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                        : row.available
                        ? <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">{t("available")}</span>
                        : <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400">{t("unavailable")}</span>
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Feature flags */}
      <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">{t("flagsTitle")}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{t("flagsIntro")}</p>
        <div className="flex items-center justify-between p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{tAssets("form.aiPriceSearch")}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t("rrpFlagHelp")}</p>
          </div>
          <button
            onClick={toggleRrpEnabled}
            disabled={togglingRrp}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none flex-shrink-0 ml-4 ${
              form.rrpEnabled ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
            } ${togglingRrp ? "opacity-50 cursor-not-allowed" : ""}`}
            aria-checked={form.rrpEnabled}
            aria-label={tAssets("form.aiPriceSearch")}
            role="switch"
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              form.rrpEnabled ? "translate-x-6 rtl:-translate-x-6" : "translate-x-1 rtl:-translate-x-1"
            }`} />
          </button>
        </div>

        <div className="flex items-center justify-between p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{t("cachingFlag")}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t("cachingFlagHelp")}</p>
          </div>
          <button
            onClick={toggleCachingEnabled}
            disabled={togglingCaching}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none flex-shrink-0 ml-4 ${
              form.promptCachingEnabled ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
            } ${togglingCaching ? "opacity-50 cursor-not-allowed" : ""}`}
            aria-checked={form.promptCachingEnabled}
            aria-label={t("cachingFlag")}
            role="switch"
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              form.promptCachingEnabled ? "translate-x-6 rtl:-translate-x-6" : "translate-x-1 rtl:-translate-x-1"
            }`} />
          </button>
        </div>
      </div>
    </div>
  );
}
