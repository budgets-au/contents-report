"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, Loader2, X } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { locationOverrides } from "@/components/assets/inline-location-picker";

type Property = { id: string; name: string };

// Persists property changes across client-side navigations within the session
const propertyOverrides = new Map<string, string>(); // assetId -> property name

export function InlinePropertyPicker({
  assetId,
  initialPropertyName,
}: {
  assetId: string;
  initialPropertyName: string | null;
}) {
  const [properties, setProperties] = useState<Property[]>([]);
  const [current, setCurrent] = useState(() =>
    propertyOverrides.has(assetId) ? propertyOverrides.get(assetId)! : (initialPropertyName ?? "")
  );
  const tCommon = useTranslations("common");
  const tFields = useTranslations("fields");
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 5000);
    fetch("/api/properties", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setProperties(d ?? []))
      .catch(() => {})
      .finally(() => clearTimeout(timeout));
  }, []);

  async function handleChange(value: string) {
    const newName = value === "__none__" ? "" : value;
    const prop = properties.find((p) => p.name === newName);
    const newId = prop?.id ?? null;
    const previousName = current;
    setCurrent(newName);
    propertyOverrides.set(assetId, newName);
    setSaving(true);
    setSaved(false);
    setError(false);
    try {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId: newId }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
        // Clear any cached location for this asset so InlineLocationPicker
        // remounts with the fresh server value (which may be null) rather
        // than the stale module-level override.
        locationOverrides.delete(assetId);
        router.refresh();
      } else {
        setCurrent(previousName);
        propertyOverrides.set(assetId, previousName);
        setError(true);
        setErrorMsg(tCommon("saveFailed"));
        setTimeout(() => { setError(false); setErrorMsg(""); }, 3000);
      }
    } catch {
      setCurrent(previousName);
      propertyOverrides.set(assetId, previousName);
      setError(true);
      setErrorMsg(tCommon("saveFailed"));
      setTimeout(() => { setError(false); setErrorMsg(""); }, 3000);
    } finally {
      setSaving(false);
    }
  }

  const selectValue = current || "__none__";

  return (
    <div className="flex items-center gap-2 text-sm">
      <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
      <span className="text-gray-500 dark:text-gray-300">{tFields("location")}</span>
      <div className="ms-auto flex items-center gap-1.5">
        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
        {saved && <Check className="w-3.5 h-3.5 text-green-500" />}
        {error && (
          <span className="flex items-center gap-1">
            <X className="w-3.5 h-3.5 text-red-500" />
            {errorMsg && <span className="text-xs text-red-500">{errorMsg}</span>}
          </span>
        )}
        <Select.Root value={selectValue} onValueChange={handleChange}>
          <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
            <Select.Value>
              <span>{current || <span className="text-gray-400 dark:text-gray-500 font-normal">{tCommon("notSet")}</span>}</span>
            </Select.Value>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              position="popper"
              sideOffset={4}
              className="z-50 min-w-[160px] max-w-[240px] max-h-[var(--radix-select-content-available-height)] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
            >
              <Select.Viewport className="p-1 overflow-y-auto">
                <Select.Item
                  value="__none__"
                  className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                >
                  <Select.ItemText>{tCommon("notSet")}</Select.ItemText>
                </Select.Item>
                {properties.map((prop) => (
                  <Select.Item
                    key={prop.id}
                    value={prop.name}
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{prop.name}</Select.ItemText>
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
