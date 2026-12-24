"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutGrid, Building2, ChevronDown, MapPin, ListChecks } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import type { ReportSettings } from "@/lib/report-settings";


interface Props {
  settings: ReportSettings;
  properties: { id: string; name: string }[];
  locations: string[];
}

export function ReportFilters({ settings, properties, locations }: Props) {
  const t = useTranslations("report");
  const tFields = useTranslations("fields");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(settings);

  function update(patch: Partial<ReportSettings>) {
    const next = { ...settings, ...patch };
    startTransition(async () => {
      setOptimistic(next);       // buttons reflect new state immediately
      await fetch("/api/report-settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      }).catch(() => {});
      router.refresh();           // data updates in background, no skeleton
    });
  }

  const { property, location, group, audit } = optimistic;

  return (
    <div className="flex flex-wrap items-center gap-3 mb-6 print:hidden">


      {/* Property filter */}
      {properties.length > 0 && (
        <div className="flex items-center gap-2 text-base">
          <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-gray-500 dark:text-gray-300">{tFields("location")}</span>
          <Select.Root value={property || "__all__"} onValueChange={(v) => update({ property: v === "__all__" ? "" : v })}>
            <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
              <Select.Value>
                {property === "__none__"
                  ? <span>{t("propertyNone")}</span>
                  : property
                  ? <span>{properties.find((p) => p.id === property)?.name ?? property}</span>
                  : <span className="text-gray-400 dark:text-gray-500 font-normal">{t("propertyAll")}</span>
                }
              </Select.Value>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content
                position="popper"
                sideOffset={4}
                className="z-50 min-w-[160px] max-w-[240px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
              >
                <Select.Viewport className="p-1">
                  <Select.Item
                    value="__all__"
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{t("propertyAll")}</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="__none__"
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{t("propertyNone")}</Select.ItemText>
                  </Select.Item>
                  {properties.map((p) => (
                    <Select.Item
                      key={p.id}
                      value={p.id}
                      className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                    >
                      <Select.ItemText>{p.name}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      )}

      {/* Location filter — when the current scope has locations */}
      {locations.length > 0 && (
        <div className="flex items-center gap-2 text-base">
          <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-gray-500 dark:text-gray-300">{tFields("room")}</span>
          <Select.Root value={location || "__all__"} onValueChange={(v) => update({ location: v === "__all__" ? "" : v })}>
            <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
              <Select.Value>
                {location === "__none__"
                  ? <span>{t("unassigned")}</span>
                  : location
                  ? <span>{location}</span>
                  : <span className="text-gray-400 dark:text-gray-500 font-normal">{t("propertyAll")}</span>}
              </Select.Value>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="popper" sideOffset={4} className="z-50 min-w-[160px] max-w-[240px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden">
                <Select.Viewport className="p-1 max-h-[280px] overflow-y-auto">
                  <Select.Item value="__all__" className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none">
                    <Select.ItemText>{t("propertyAll")}</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="__none__" className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none">
                    <Select.ItemText>{t("unassigned")}</Select.ItemText>
                  </Select.Item>
                  {locations.map((loc) => (
                    <Select.Item key={loc} value={loc} className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none">
                      <Select.ItemText>{loc}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      )}

      {/* Audit checklist toggle (printable tick-box list for offline audits) */}
      <button
        onClick={() => update({ audit: !audit })}
        className={`ml-auto flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
          audit
            ? "bg-blue-600 text-white border-blue-600"
            : "text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
        }`}
        title={t("auditToggleTitle")}
      >
        <ListChecks className="w-4 h-4" /> {t("auditToggle")}
      </button>

      {/* Group selector (hidden in audit mode, which always groups by location) */}
      {!audit && (
        <div className="flex items-center gap-2 text-base">
          <LayoutGrid className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-gray-500 dark:text-gray-300">{t("filterView")}</span>
          <Select.Root value={group} onValueChange={(v) => update({ group: v as "room" | "category" })}>
            <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
              <Select.Value>
                <span>{group === "room" ? tFields("room") : tFields("category")}</span>
              </Select.Value>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content
                position="popper"
                sideOffset={4}
                className="z-50 min-w-[140px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
              >
                <Select.Viewport className="p-1">
                  <Select.Item
                    value="room"
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{tFields("room")}</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="category"
                    className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                  >
                    <Select.ItemText>{tFields("category")}</Select.ItemText>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      )}

    </div>
  );
}
