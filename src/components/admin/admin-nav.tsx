"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

// id = ?tab= value (internal); label = admin.nav message key.
const TABS = [
  { id: "users",       label: "users" },
  { id: "stats",       label: "stats" },
  { id: "api",         label: "api" },
  { id: "models",      label: "models" },
  { id: "locations",   label: "roomTemplates" },
  { id: "inventories", label: "workspaces" },
  { id: "backup",      label: "backup" },
] as const;

export function AdminNav() {
  const t = useTranslations("admin.nav");
  const searchParams = useSearchParams();
  const active = searchParams.get("tab") ?? "users";

  return (
    <div className="sticky top-0 z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 bg-white/90 dark:bg-gray-900/90 backdrop-blur border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-1 py-2">
      {TABS.map(({ id, label }) => (
        <Link
          key={id}
          href={`/admin?tab=${id}`}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            active === id
              ? "bg-blue-600 text-white"
              : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800"
          }`}
        >
          {t(label)}
        </Link>
      ))}
    </div>
  );
}
