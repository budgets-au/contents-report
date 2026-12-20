import { PageMain } from "@/components/layout/page-main";

export default function ReportLoading() {
  return (
    <div className="flex flex-col flex-1">
      <div className="h-14 border-b border-gray-200 dark:border-gray-700" />
      <PageMain className="animate-pulse">
        <div>

          {/* Page header: icon + title + subtitle, print button */}
          <div className="flex items-start justify-between mb-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 bg-gray-200 dark:bg-gray-700 rounded" />
                <div className="h-6 w-36 bg-gray-200 dark:bg-gray-700 rounded" />
              </div>
              <div className="h-3.5 w-56 bg-gray-200 dark:bg-gray-700 rounded" />
            </div>
            <div className="h-9 w-24 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>

          {/* Filter bar: type, property, group-by */}
          <div className="flex flex-wrap gap-2 mb-6 items-center">
            <div className="h-9 w-32 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            <div className="h-9 w-32 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            <div className="h-9 w-40 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>

          {/* Summary stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-0 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden mb-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="p-4 border-e border-b border-gray-200 dark:border-gray-700 last:border-e-0">
                <div className="h-3 w-16 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
                <div className="h-6 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
              </div>
            ))}
          </div>

          {/* Table section — Value by Location */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden mb-4">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
              <div className="h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
            </div>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800 last:border-b-0">
                <div className="w-10 h-10 rounded-lg bg-gray-200 dark:bg-gray-700 flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-2/5" />
                  <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/4" />
                </div>
                <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded flex-shrink-0" />
              </div>
            ))}
          </div>

          {/* Second table section — Value by Category */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
              <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800 last:border-b-0">
                <div className="w-10 h-10 rounded-lg bg-gray-200 dark:bg-gray-700 flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-2/5" />
                  <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/4" />
                </div>
                <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded flex-shrink-0" />
              </div>
            ))}
          </div>

        </div>
      </PageMain>
    </div>
  );
}
