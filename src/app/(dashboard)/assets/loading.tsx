import { PageMain } from "@/components/layout/page-main";

export default function AssetsLoading() {
  return (
    <div className="flex flex-col flex-1">
      <div className="h-14 border-b border-gray-200 dark:border-gray-700" />

      {/* Sticky filter bar — outside main, matches the two-column filter layout */}
      <div className="sticky top-14 lg:top-16 z-20 px-4 lg:px-6 bg-gray-50 dark:bg-gray-950 py-3 border-b border-gray-200 dark:border-gray-800 animate-pulse">
        <div className="flex justify-between items-start gap-2">
          <div className="flex flex-col gap-2">
            <div className="h-8 w-36 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            <div className="h-8 w-36 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>
          <div className="flex flex-col gap-2 items-end">
            <div className="h-8 w-36 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            <div className="h-8 w-28 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>
        </div>
      </div>

      <PageMain width="full" className="pt-0 lg:pt-0 animate-pulse">
        {/* Results header: count + detail toggle */}
        <div className="flex items-center justify-between mb-3 mt-3">
          <div className="h-4 w-20 bg-gray-200 dark:bg-gray-700 rounded" />
          <div className="flex gap-2">
            <div className="h-7 w-24 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            <div className="h-7 w-24 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>
        </div>

        {/* Asset rows — matches divide-y list layout */}
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-stretch min-h-[80px]">
              {/* Thumbnail */}
              <div className="w-20 flex-shrink-0 bg-gray-200 dark:bg-gray-700 self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700" />
              {/* Content */}
              <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center gap-2">
                <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-2/5" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
              </div>
              {/* Checkbox */}
              <div className="flex items-center justify-center w-8 flex-shrink-0">
                <div className="w-5 h-5 rounded-md bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          ))}
        </div>
      </PageMain>
    </div>
  );
}
