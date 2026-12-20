"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Select from "@radix-ui/react-select";
import { ChevronDown, LayoutList } from "lucide-react";
import { useTranslations } from "next-intl";

interface Tab {
  id: string;
  label: string;
  count?: number;
}

interface WorklistTabPickerProps {
  tabs: Tab[];
  currentTab: string;
  currentLocation: string;
}

export function WorklistTabPicker({ tabs, currentTab, currentLocation }: WorklistTabPickerProps) {
  const t = useTranslations("worklist");
  const router = useRouter();
  const [, startTransition] = useTransition();

  const current = tabs.find((tab) => tab.id === currentTab);

  function handleChange(value: string) {
    const params = new URLSearchParams({ tab: value });
    if (value === "photos" && currentLocation) params.set("location", currentLocation);
    startTransition(() => router.push(`/worklist?${params.toString()}`));
  }

  return (
    <div className="flex items-center gap-2 text-base">
      <LayoutList className="w-4 h-4 text-gray-400 shrink-0" />
      <span className="text-gray-500 dark:text-gray-300">{t("tabLabel")}</span>
      <Select.Root value={currentTab} onValueChange={handleChange}>
        <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
          <Select.Value>
            {current ? (
              <span className="flex items-center gap-1.5">
                {current.label}
                {current.count !== undefined && (
                  <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-full px-1.5 py-0.5 font-normal">
                    {current.count}
                  </span>
                )}
              </span>
            ) : null}
          </Select.Value>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={4}
            className="z-50 min-w-[200px] max-h-[var(--radix-select-content-available-height)] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
          >
            <Select.Viewport className="p-1 overflow-y-auto">
              {tabs.map((tab) => (
                <Select.Item
                  key={tab.id}
                  value={tab.id}
                  className="flex items-center justify-between px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                >
                  <Select.ItemText>{tab.label}</Select.ItemText>
                  {tab.count !== undefined && (
                    <span className="ms-2 text-xs bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 rounded-full px-1.5 py-0.5">
                      {tab.count}
                    </span>
                  )}
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
