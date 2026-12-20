import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Every dashboard page's content area. One left edge (aligned with the topbar
// title), one padding and one bottom clearance for the action bar, and a fixed
// set of widths so pages don't drift: "wide" (default) for nearly everything,
// "form" for the single-column item editor, "full" for the item grid.
const WIDTHS = {
  wide: "max-w-5xl",
  form: "max-w-3xl",
  full: "",
} as const;

export function PageMain({
  width = "wide",
  className,
  children,
}: {
  width?: keyof typeof WIDTHS;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main className={cn("flex-1 w-full p-4 lg:p-6 pb-40 lg:pb-28", WIDTHS[width], className)}>
      {children}
    </main>
  );
}
