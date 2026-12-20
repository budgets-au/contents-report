"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as Select from "@radix-ui/react-select";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

interface FilterPickerProps {
  paramName: string;
  options: { label: string; value: string }[];
  current: string;
  iconNode: React.ReactNode;
  label: string;
  allLabel?: string;
}

export function FilterPicker({
  paramName, options, current, iconNode, label, allLabel: allLabelProp,
}: FilterPickerProps) {
  const tCommon = useTranslations("common");
  const allLabel = allLabelProp ?? tCommon("all");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function handleChange(value: string) {
    // Persist filter selection across navigation (same pattern as asset-sort cookie)
    if (value === "__all__") {
      document.cookie = `asset-filter-${paramName}=;path=/;max-age=0`;
    } else {
      document.cookie = `asset-filter-${paramName}=${encodeURIComponent(value)};path=/;max-age=${60 * 60 * 24 * 365}`;
    }
    const params = new URLSearchParams(searchParams.toString());
    if (value === "__all__") params.delete(paramName);
    else { params.set(paramName, value); params.set("page", "1"); }
    // When changing property, reset the location filter — the new property
    // may not have the same locations as the previous one.
    if (paramName === "property") {
      params.delete("location");
      document.cookie = `asset-filter-location=;path=/;max-age=0`;
    }
    startTransition(() => router.push(`/assets?${params.toString()}`));
  }

  const displayValue = current
    ? options.find((o) => o.value === current)?.label ?? current
    : null;

  return (
    <div className="flex items-center gap-2 text-base">
      {iconNode}
      <span className="text-gray-500 dark:text-gray-300">{label}</span>
      <Select.Root value={current || "__all__"} onValueChange={handleChange}>
        <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
          <Select.Value>
            {displayValue
              ? <span>{displayValue}</span>
              : <span className="text-gray-400 dark:text-gray-500 font-normal">{allLabel}</span>
            }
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
                value="__all__"
                className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
              >
                <Select.ItemText>{allLabel}</Select.ItemText>
              </Select.Item>
              {options.map((opt) => (
                <Select.Item
                  key={opt.value}
                  value={opt.value}
                  className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                >
                  <Select.ItemText>{opt.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
