"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Sparkles, ListOrdered, Globe, QrCode } from "lucide-react";

function Toggle({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${
        checked ? "bg-blue-600" : "bg-gray-200 dark:bg-gray-700"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function PreferencesTab({ rrpEnabled = true }: { rrpEnabled?: boolean }) {
  const t = useTranslations("settings");
  const tAssets = useTranslations("assets");
  const [showIdentifyButton, setShowIdentifyButton] = useState(true);
  const [autoIdentify, setAutoIdentify] = useState(false);
  const [worklistAutoAdvance, setWorklistAutoAdvance] = useState(false);
  const [showAiPriceSearch, setShowAiPriceSearch] = useState(false);
  const [enableQrCodes, setEnableQrCodes] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setShowIdentifyButton(localStorage.getItem("pref_show_identify_button") !== "0");
    setAutoIdentify(localStorage.getItem("pref_auto_identify") === "1");
    setWorklistAutoAdvance(localStorage.getItem("pref_worklist_auto_advance") === "1");
    setShowAiPriceSearch(localStorage.getItem("pref_show_ai_price_search") === "1");
    setEnableQrCodes(localStorage.getItem("pref_enable_qr_codes") === "1");
    setMounted(true);
  }, []);

  function toggleShowIdentifyButton() {
    const next = !showIdentifyButton;
    setShowIdentifyButton(next);
    localStorage.setItem("pref_show_identify_button", next ? "1" : "0");
  }

  function toggleAutoIdentify() {
    const next = !autoIdentify;
    setAutoIdentify(next);
    localStorage.setItem("pref_auto_identify", next ? "1" : "0");
  }

  function toggleWorklistAutoAdvance() {
    const next = !worklistAutoAdvance;
    setWorklistAutoAdvance(next);
    localStorage.setItem("pref_worklist_auto_advance", next ? "1" : "0");
  }

  function toggleShowAiPriceSearch() {
    const next = !showAiPriceSearch;
    setShowAiPriceSearch(next);
    localStorage.setItem("pref_show_ai_price_search", next ? "1" : "0");
  }

  function toggleEnableQrCodes() {
    const next = !enableQrCodes;
    setEnableQrCodes(next);
    localStorage.setItem("pref_enable_qr_codes", next ? "1" : "0");
  }

  if (!mounted) return null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between py-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-950 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{tAssets("form.identifyAI")}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t("preferences.identifyDesc")}
            </p>
          </div>
        </div>
        <Toggle checked={showIdentifyButton} onToggle={toggleShowIdentifyButton} />
      </div>
      <div className="flex items-center justify-between py-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-950 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{t("preferences.autoIdentify")}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t("preferences.autoIdentifyDesc")}
            </p>
          </div>
        </div>
        <Toggle checked={autoIdentify} onToggle={toggleAutoIdentify} />
      </div>
      <div className="flex items-center justify-between py-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 flex items-center justify-center flex-shrink-0 mt-0.5">
            <ListOrdered className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{t("preferences.autoAdvanceTitle")}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t("preferences.autoAdvanceDesc")}
            </p>
          </div>
        </div>
        <Toggle checked={worklistAutoAdvance} onToggle={toggleWorklistAutoAdvance} />
      </div>
      {rrpEnabled && (
        <div className="flex items-center justify-between py-4 border-t border-gray-100 dark:border-gray-800">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{tAssets("form.aiPriceSearch")}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t("preferences.priceSearchDesc")}
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5">
                {t("preferences.priceSearchCost")}
              </p>
            </div>
          </div>
          <Toggle checked={showAiPriceSearch} onToggle={toggleShowAiPriceSearch} />
        </div>
      )}
      <div className="flex items-center justify-between py-4 border-t border-gray-100 dark:border-gray-800">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0 mt-0.5">
            <QrCode className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{t("preferences.qrTitle")}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t("preferences.qrDesc")}
            </p>
          </div>
        </div>
        <Toggle checked={enableQrCodes} onToggle={toggleEnableQrCodes} />
      </div>
    </div>
  );
}
