"use client";

import { useState } from "react";
import { Activity, Check, Loader2, X, ChevronDown } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import { useTranslations } from "next-intl";

const CONDITIONS = ["NEW", "EXCELLENT", "GOOD", "FAIR", "POOR"] as const;
type Condition = (typeof CONDITIONS)[number];

export function InlineConditionPicker({
  assetId,
  initialCondition,
}: {
  assetId: string;
  initialCondition: string;
}) {
  const tFields = useTranslations("fields");
  const label = (c: string) => ((CONDITIONS as readonly string[]).includes(c) ? tFields(`conditions.${c as Condition}`) : c);
  const [current, setCurrent] = useState<Condition>(initialCondition as Condition);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);

  async function handleChange(value: string) {
    const next = value as Condition;
    const prev = current;
    setCurrent(next);
    setSaving(true);
    setSaved(false);
    setError(false);
    try {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ condition: next }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      } else {
        setCurrent(prev);
        setError(true);
        setTimeout(() => setError(false), 3000);
      }
    } catch {
      setCurrent(prev);
      setError(true);
      setTimeout(() => setError(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <Activity className="w-4 h-4 text-gray-400 shrink-0" />
      <span className="text-gray-500 dark:text-gray-300">{tFields("condition")}</span>
      <div className="ms-auto flex items-center gap-1.5">
        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
        {saved && <Check className="w-3.5 h-3.5 text-green-500" />}
        {error && <X className="w-3.5 h-3.5 text-red-500" />}
        <Select.Root value={current} onValueChange={handleChange}>
          <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
            <Select.Value>{label(current)}</Select.Value>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              position="popper"
              sideOffset={4}
              className="z-50 min-w-[140px] max-h-[var(--radix-select-content-available-height)] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
            >
              <Select.Viewport className="p-1 overflow-y-auto">
                {CONDITIONS.map((c) => (
                  <Select.Item
                    key={c}
                    value={c}
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{label(c)}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>
    </div>
  );
}
