import { PageMain } from "@/components/layout/page-main";

export default function EditAssetLoading() {
  return (
    <div className="flex flex-col flex-1">
      <div className="h-14 border-b border-gray-200 dark:border-gray-700" />
      <PageMain width="form">
        <div className="animate-pulse space-y-6">

          {/* Photo strip */}
          <div className="flex gap-3">
            <div className="h-24 w-24 bg-gray-200 dark:bg-gray-700 rounded-xl flex-shrink-0" />
            <div className="h-24 w-24 bg-gray-200 dark:bg-gray-700 rounded-xl flex-shrink-0" />
            <div className="h-24 w-24 bg-gray-200 dark:bg-gray-700 rounded-xl flex-shrink-0 border-2 border-dashed border-gray-300 dark:border-gray-600" />
          </div>

          {/* Name */}
          <div className="space-y-1.5">
            <div className="h-3.5 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>

          {/* Category + Condition */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="h-3.5 w-20 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3.5 w-20 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
          </div>

          {/* Brand + Model */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="h-3.5 w-12 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3.5 w-14 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
          </div>

          {/* Price area: left = price field + button, right = sources panel */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="h-3.5 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
              <div className="h-9 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
            <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600" />
          </div>

          {/* Purchase date + Warranty */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3.5 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
          </div>

          {/* Location + Serial */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="h-3.5 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3.5 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <div className="h-3.5 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>

          {/* Tags */}
          <div className="space-y-1.5">
            <div className="h-3.5 w-10 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="flex gap-2">
              <div className="h-6 w-16 bg-gray-200 dark:bg-gray-700 rounded-md" />
              <div className="h-6 w-12 bg-gray-200 dark:bg-gray-700 rounded-md" />
              <div className="h-6 w-20 bg-gray-200 dark:bg-gray-700 rounded-md" />
            </div>
          </div>

        </div>
      </PageMain>
    </div>
  );
}
