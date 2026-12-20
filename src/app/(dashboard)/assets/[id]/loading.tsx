import { PageMain } from "@/components/layout/page-main";

export default function AssetDetailLoading() {
  return (
    <div className="flex flex-col flex-1">
      <div className="h-14 border-b border-gray-200 dark:border-gray-700" />
      <PageMain>
        <div className="animate-pulse">
          {/* Header: title + prev/next nav */}
          <div className="flex items-center gap-2 mb-5">
            <div className="h-7 bg-gray-200 dark:bg-gray-700 rounded-md flex-1 max-w-sm" />
            <div className="flex gap-1">
              <div className="h-8 w-8 bg-gray-200 dark:bg-gray-700 rounded-md" />
              <div className="h-8 w-8 bg-gray-200 dark:bg-gray-700 rounded-md" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: image gallery */}
            <div className="lg:col-span-2 space-y-6">
              <div className="aspect-video bg-gray-200 dark:bg-gray-700 rounded-xl" />
            </div>

            {/* Right: info cards */}
            <div className="space-y-4">
              {/* Receipts & documents */}
              <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded-xl" />

              {/* Value card: price / condition / category */}
              <div className="bg-gray-200 dark:bg-gray-700 rounded-xl p-5 space-y-3">
                <div className="flex justify-between">
                  <div className="h-3.5 w-16 bg-gray-300 dark:bg-gray-600 rounded" />
                  <div className="h-3.5 w-20 bg-gray-300 dark:bg-gray-600 rounded" />
                </div>
                <div className="flex justify-between">
                  <div className="h-3.5 w-20 bg-gray-300 dark:bg-gray-600 rounded" />
                  <div className="h-5 w-16 bg-gray-300 dark:bg-gray-600 rounded-md" />
                </div>
                <div className="flex justify-between">
                  <div className="h-3.5 w-16 bg-gray-300 dark:bg-gray-600 rounded" />
                  <div className="h-5 w-20 bg-gray-300 dark:bg-gray-600 rounded-md" />
                </div>
              </div>

              {/* Dates & location card: property / location / brand / serial / dates */}
              <div className="bg-gray-200 dark:bg-gray-700 rounded-xl p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex justify-between items-center">
                    <div className="h-3.5 w-20 bg-gray-300 dark:bg-gray-600 rounded" />
                    <div className="h-3.5 w-24 bg-gray-300 dark:bg-gray-600 rounded" />
                  </div>
                ))}
              </div>

              {/* Tags card */}
              <div className="bg-gray-200 dark:bg-gray-700 rounded-xl p-5">
                <div className="flex gap-2">
                  <div className="h-5 w-14 bg-gray-300 dark:bg-gray-600 rounded-md" />
                  <div className="h-5 w-10 bg-gray-300 dark:bg-gray-600 rounded-md" />
                  <div className="h-5 w-16 bg-gray-300 dark:bg-gray-600 rounded-md" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
