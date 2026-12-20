"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

interface AssetNavProps {
  prevHref: string | null;
  nextHref: string | null;
}

export function AssetNav({ prevHref, nextHref }: AssetNavProps) {
  const tNav = useTranslations("assets.nav");
  const router = useRouter();
  const touchStart = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft"  && prevHref) router.push(prevHref);
      if (e.key === "ArrowRight" && nextHref) router.push(nextHref);
    }

    function onTouchStart(e: TouchEvent) {
      const t = e.touches[0];
      touchStart.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    }

    function onTouchEnd(e: TouchEvent) {
      if (!touchStart.current) return;
      const { x: startX, y: startY, t: startT } = touchStart.current;
      touchStart.current = null;
      const diffX = e.changedTouches[0].clientX - startX;
      const diffY = e.changedTouches[0].clientY - startY;
      const elapsed = Date.now() - startT;

      // Must be clearly horizontal (not a scroll), fast enough to be intentional,
      // and exceed a distance threshold that's hard to hit accidentally.
      const isHorizontal = Math.abs(diffX) > Math.abs(diffY) * 2;
      const isIntentional = Math.abs(diffX) > 120 && elapsed < 400;
      if (!isHorizontal || !isIntentional) return;

      if (diffX >  0 && prevHref) router.push(prevHref);
      if (diffX <  0 && nextHref) router.push(nextHref);
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchend",   onTouchEnd,   { passive: true });
    return () => {
      document.removeEventListener("keydown",     onKeyDown);
      document.removeEventListener("touchstart",  onTouchStart);
      document.removeEventListener("touchend",    onTouchEnd);
    };
  }, [prevHref, nextHref, router]);

  if (!prevHref && !nextHref) return null;

  return (
    <div className="flex items-center gap-1">
      {prevHref ? (
        <Link
          href={prevHref}
          className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          title={tNav("previous")}
        >
          <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
        </Link>
      ) : (
        <span className="p-1.5 text-gray-200 dark:text-gray-700"><ChevronLeft className="w-5 h-5 rtl:rotate-180" /></span>
      )}
      {nextHref ? (
        <Link
          href={nextHref}
          className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          title={tNav("next")}
        >
          <ChevronRight className="w-5 h-5 rtl:rotate-180" />
        </Link>
      ) : (
        <span className="p-1.5 text-gray-200 dark:text-gray-700"><ChevronRight className="w-5 h-5 rtl:rotate-180" /></span>
      )}
    </div>
  );
}
