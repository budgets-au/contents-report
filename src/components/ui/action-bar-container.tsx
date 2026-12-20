import React from "react";

/** The bar's markup (see ActionBar in action-bar.tsx). */
export function ActionBarContainer({
  children,
  panel,
  label,
}: {
  children: React.ReactNode;
  panel?: React.ReactNode;
  label?: string;
}) {
  return (
    <div className="!border-0 fixed end-0 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 z-40 flex max-w-full flex-col items-end gap-2 print:hidden">
      {panel && (
        <div className="me-3 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
          {panel}
        </div>
      )}
      {/* Scrolls sideways only if a page ever has more actions than fit a phone. */}
      <div
        role="toolbar"
        aria-label={label}
        className="flex max-w-full items-center gap-1 overflow-x-auto rounded-s-[18px] bg-blue-600 py-1.5 ps-1.5 pe-2 text-white shadow-xl ring-1 ring-black/10 dark:ring-white/10"
      >
        {children}
      </div>
    </div>
  );
}
