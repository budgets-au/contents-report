"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { X, PartyPopper, Camera, BookOpen } from "lucide-react";
import Link from "next/link";

// Shown once, right after onboarding (/assets?welcome=1): confirms the property
// and rooms that were just set up and points at the next step — adding items.
export function WelcomeBanner({ propertyName, rooms }: { propertyName: string | null; rooms: number }) {
  const t = useTranslations("guide.welcome");
  const tCommon = useTranslations("common");
  const router = useRouter();

  function dismiss() {
    // Remove the welcome param without a full reload
    const url = new URL(window.location.href);
    url.searchParams.delete("welcome");
    router.replace(url.pathname + (url.search === "?" ? "" : url.search));
  }

  const b = (chunks: React.ReactNode) => <b className="font-semibold">{chunks}</b>;
  const body = !propertyName
    ? t("bodyGeneric")
    : rooms > 0
    ? t.rich("body", { property: propertyName, rooms, b })
    : t.rich("bodyNoRooms", { property: propertyName, b });

  return (
    <div className="flex items-start gap-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 mb-4">
      <PartyPopper className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">{t("title")}</p>
        <p className="text-sm text-blue-800 dark:text-blue-200 mt-0.5">{body}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
          <Link
            href="/worklist/capture"
            onClick={dismiss}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />{t("walkthrough")}
          </Link>
          <Link
            href="/guide"
            onClick={dismiss}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />{t("viewGuide")}
          </Link>
        </div>
      </div>
      <button
        onClick={dismiss}
        aria-label={tCommon("dismiss")}
        className="p-2 -me-2 text-blue-400 dark:text-blue-500 hover:text-blue-600 dark:hover:text-blue-300 flex-shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
