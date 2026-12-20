"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

const TAB_IDS = [
  "account",
  "properties",
  "categories",
  "tags",
  "data",
  "activity",
  "preferences",
  "about",
] as const;

export function SettingsNav() {
  const searchParams = useSearchParams();
  const active = searchParams.get("tab") ?? "account";
  const t = useTranslations("settings");

  return (
    <div className="sticky top-0 z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 bg-white/90 dark:bg-gray-900/90 backdrop-blur border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-1 py-2">
      {TAB_IDS.map((id) => {
        const key = `${id}.title`;
        return (
          <Link
            key={id}
            href={`/settings?tab=${id}`}
            aria-current={active === id ? "page" : undefined}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
              active === id
                ? "bg-blue-600 text-white"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            {t(key as Parameters<typeof t>[0])}
          </Link>
        );
      })}
    </div>
  );
}
