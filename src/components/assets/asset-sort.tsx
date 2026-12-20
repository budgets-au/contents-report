"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import * as Select from "@radix-ui/react-select";

const SORT_OPTIONS = [
  { value: "date-desc", labelKey: "sort.newest" },
  { value: "date-asc",  labelKey: "sort.oldest" },
  { value: "name-asc",  labelKey: "sort.nameAZ" },
  { value: "name-desc", labelKey: "sort.nameZA" },
  { value: "cost-desc", labelKey: "sort.costHigh" },
  { value: "cost-asc",  labelKey: "sort.costLow" },
] as const;

type SortValue = typeof SORT_OPTIONS[number]["value"];

function isValidSort(v: string): v is SortValue {
  return SORT_OPTIONS.some((o) => o.value === v);
}

export function AssetSort({ defaultSort = "date-desc" }: { defaultSort?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const t = useTranslations("assets");

  const rawSort = searchParams.get("sort") ?? defaultSort;
  const activeValue: SortValue = isValidSort(rawSort) ? rawSort : "date-desc";
  const activeOption = SORT_OPTIONS.find((o) => o.value === activeValue)!;
  const activeLabel = t(activeOption.labelKey as Parameters<typeof t>[0]);

  function handleChange(value: string) {
    document.cookie = `asset-sort=${value};path=/;max-age=${60 * 60 * 24 * 365}`;
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", value);
    params.set("page", "1");
    startTransition(() => router.push(`/assets?${params.toString()}`));
  }

  return (
    <div className="flex items-center gap-2 text-base">
      <ArrowUpDown className="w-4 h-4 text-gray-400 shrink-0" />
      <Select.Root value={activeValue} onValueChange={handleChange}>
        <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
          <Select.Value>
            <span>{activeLabel}</span>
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
              {SORT_OPTIONS.map((opt) => (
                <Select.Item
                  key={opt.value}
                  value={opt.value}
                  className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none"
                >
                  <Select.ItemText>
                    {t(opt.labelKey as Parameters<typeof t>[0])}
                  </Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
