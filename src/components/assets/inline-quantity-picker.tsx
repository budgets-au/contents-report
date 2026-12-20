"use client";

import { useState } from "react";
import { Hash, Check, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { QUANTITY_CHANGED_EVENT } from "@/components/assets/inline-total-price";

export function InlineQuantityPicker({
  assetId,
  initialQuantity,
}: {
  assetId: string;
  initialQuantity: number;
}) {
  const t = useTranslations("assets");
  const [current, setCurrent] = useState(initialQuantity);
  const [inputValue, setInputValue] = useState(String(initialQuantity));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);

  async function handleBlur() {
    const parsed = Math.max(1, parseInt(inputValue) || 1);
    setInputValue(String(parsed));
    if (parsed === current) return;
    const prev = current;
    setCurrent(parsed);
    setSaving(true);
    setSaved(false);
    setError(false);
    try {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: parsed }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
        window.dispatchEvent(new CustomEvent(QUANTITY_CHANGED_EVENT, { detail: { assetId, quantity: parsed } }));
      } else {
        setCurrent(prev);
        setInputValue(String(prev));
        setError(true);
        setTimeout(() => setError(false), 3000);
      }
    } catch {
      setCurrent(prev);
      setInputValue(String(prev));
      setError(true);
      setTimeout(() => setError(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <Hash className="w-4 h-4 text-gray-400 shrink-0" />
      <span className="text-gray-500 dark:text-gray-300">{t("detail.quantity")}</span>
      <div className="ms-auto flex items-center gap-1.5">
        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
        {saved && <Check className="w-3.5 h-3.5 text-green-500" />}
        {error && <X className="w-3.5 h-3.5 text-red-500" />}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={99999}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          className="w-16 text-end font-medium text-gray-900 dark:text-white bg-transparent border-b border-transparent hover:border-gray-300 dark:hover:border-gray-600 focus:border-blue-500 dark:focus:border-blue-400 focus:outline-none transition-colors"
        />
      </div>
    </div>
  );
}
