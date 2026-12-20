import { PageMain } from "@/components/layout/page-main";

export default function WorklistLoading() {
  return (
    <div className="flex flex-col flex-1">
      <div className="h-14 border-b border-gray-200 dark:border-gray-700" />
      <PageMain className="animate-pulse">
        {/* Tab bar: 3 tabs, first highlighted */}
        <div className="flex items-center gap-1 mb-6 bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
          <div className="flex-1 h-9 bg-blue-600 rounded-lg" />
          <div className="flex-1 h-9 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          <div className="flex-1 h-9 bg-gray-200 dark:bg-gray-700 rounded-lg" />
        </div>

        {/* Group 1 header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="h-4 w-6 bg-gray-200 dark:bg-gray-700 rounded-full" />
          </div>
          <div className="h-3 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
        </div>
        {/* Photo rows */}
        <div className="divide-y divide-gray-200 dark:divide-gray-700 mb-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-stretch min-h-[80px]">
              <div className="w-20 flex-shrink-0 bg-gray-200 dark:bg-gray-700 self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700" />
              <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center gap-2">
                <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/5" />
              </div>
              <div className="flex items-center justify-center w-8 flex-shrink-0">
                <div className="w-5 h-5 rounded-md bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          ))}
        </div>

        {/* Group 2 header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-4 w-20 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="h-4 w-6 bg-gray-200 dark:bg-gray-700 rounded-full" />
          </div>
          <div className="h-3 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
        </div>
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex items-stretch min-h-[80px]">
              <div className="w-20 flex-shrink-0 bg-gray-200 dark:bg-gray-700 self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700" />
              <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center gap-2">
                <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/5" />
              </div>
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
