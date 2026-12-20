"use client";

import { useRouter } from "next/navigation";

export function ClearFiltersLink({ label }: { label: string }) {
  const router = useRouter();

  function handleClick() {
    // Clear persisted filter cookies so returning to /assets starts fresh
    for (const name of ["property", "location", "category"]) {
      document.cookie = `asset-filter-${name}=;path=/;max-age=0`;
    }
    router.push("/assets");
  }

  return (
    <button
      onClick={handleClick}
      className="inline-flex items-center gap-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-5 py-2.5 rounded-lg font-medium hover:bg-gray-200 dark:hover:bg-gray-700"
    >
      {label}
    </button>
  );
}
