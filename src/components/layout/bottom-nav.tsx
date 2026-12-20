"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Package, FileText, PlusCircle, Camera, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");

  const tabs = [
    { href: "/assets", label: t("assets"), icon: Package },
    { href: "/worklist", label: t("worklist"), icon: Camera },
    { href: "/assets/new", label: tCommon("add"), icon: PlusCircle, highlight: true },
    { href: "/report", label: t("report"), icon: FileText },
    { href: "/settings", label: t("settings"), icon: Settings },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 start-0 end-0 bg-white dark:bg-gray-900 border-t border-stone-200 dark:border-gray-800 z-30" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="flex items-center justify-around h-16">
        {tabs.map(({ href, label, icon: Icon, highlight }) => {
          const active =
            pathname === href ||
            (href !== "/assets/new" && pathname.startsWith(href + "/"));

          if (highlight) {
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className="flex flex-col items-center justify-center -mt-5"
              >
                <div className="w-14 h-14 bg-blue-600 rounded-full flex items-center justify-center shadow-lg">
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </Link>
            );
          }

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 w-16 h-full transition-colors",
                active ? "text-blue-600" : "text-gray-400 dark:text-gray-500"
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
