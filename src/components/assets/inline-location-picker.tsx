"use client";

import { useState, useEffect } from "react";
import { MapPin, Check, Loader2, X } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

type Location = { id: string; name: string };

// Persists location changes across client-side navigations within the session
export const locationOverrides = new Map<string, string>();

export function InlineLocationPicker({
  assetId,
  initialLocation,
  propertyId,
}: {
  assetId: string;
  initialLocation: string | null;
  propertyId: string | null;
}) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [current, setCurrent] = useState(() =>
    locationOverrides.has(assetId) ? locationOverrides.get(assetId)! : (initialLocation ?? "")
  );
  const tFields = useTranslations("fields");
  const tCommon = useTranslations("common");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!propertyId) {
      setLocations([]);
      return;
    }
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 5000);
    fetch(`/api/locations?propertyId=${encodeURIComponent(propertyId)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setLocations(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => clearTimeout(timeout));
  }, [propertyId]);

  if (!propertyId) return null;

  async function handleChange(value: string) {
    const newLocation = value === "__none__" ? "" : value;
    const previousLocation = current;
    setCurrent(newLocation);
    locationOverrides.set(assetId, newLocation);
    setSaving(true);
    setSaved(false);
    setError(false);
    try {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: newLocation || null }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      } else {
        setCurrent(previousLocation);
        locationOverrides.set(assetId, previousLocation);
        setError(true);
        setErrorMsg(tCommon("saveFailed"));
        setTimeout(() => { setError(false); setErrorMsg(""); }, 3000);
      }
    } catch {
      setCurrent(previousLocation);
      locationOverrides.set(assetId, previousLocation);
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
      <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
      <span className="text-gray-500 dark:text-gray-300">{tFields("room")}</span>
      <div className="ms-auto flex items-center gap-1.5">
        {saving && <span role="status" aria-label={tCommon("saving")}><Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" aria-hidden="true" /></span>}
        {saved && <span role="status" aria-label={tCommon("saved")}><Check className="w-3.5 h-3.5 text-green-500" aria-hidden="true" /></span>}
        {error && (
          <span role="alert" className="flex items-center gap-1">
            <X className="w-3.5 h-3.5 text-red-500" aria-hidden="true" />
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
                {locations.map((loc) => (
                  <Select.Item
                    key={loc.id}
                    value={loc.name}
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{loc.name}</Select.ItemText>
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
