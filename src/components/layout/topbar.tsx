"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Menu, User, Search, X, QrCode } from "lucide-react";
import { useShell } from "./shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { PwaInstallButton } from "@/components/pwa-install-button";
import { useTranslations } from "next-intl";
import { QrScannerModal } from "@/components/assets/qr-scanner-modal";

function GlobalSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const tAssets = useTranslations("assets");
  const tNav = useTranslations("nav");
  const isAssetsPage = pathname === "/assets";

  // Reflect the current search param when on the assets page, blank otherwise
  const [value, setValue] = useState(() => isAssetsPage ? (searchParams.get("search") ?? "") : "");
  const inputRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);
  const [qrPrefEnabled, setQrPrefEnabled] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    setMounted(true);
    setQrPrefEnabled(localStorage.getItem("pref_enable_qr_codes") === "1");
  }, []);

  const effectiveQrPref = mounted && qrPrefEnabled;

  useEffect(() => {
    if (isAssetsPage) {
      setValue(searchParams.get("search") ?? "");
    } else {
      setValue("");
    }
  }, [isAssetsPage, searchParams]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (value.trim()) params.set("search", value.trim());
    startTransition(() => router.push(`/assets${params.size ? `?${params}` : ""}`));
  }

  function clear() {
    setValue("");
    inputRef.current?.focus();
    if (isAssetsPage) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("search");
      startTransition(() => router.push(`/assets?${params.toString()}`));
    }
  }

  return (
    <form onSubmit={handleSearch} className="relative w-full max-w-xs sm:max-w-sm lg:max-w-md">
      <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={tAssets("searchPlaceholder")}
        disabled={isPending}
        className={`w-full h-9 ps-9 ${value && effectiveQrPref ? "pr-14" : "pr-8"} text-sm rounded-lg border border-stone-200 dark:border-gray-700 bg-stone-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-stone-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors disabled:opacity-60`}
      />
      {value && (
        <button
          type="button"
          onClick={clear}
          aria-label={tNav("clearSearch")}
          className={`absolute ${effectiveQrPref ? "right-8" : "right-2"} top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300`}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      {effectiveQrPref && (
        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          aria-label={tNav("scanQr")}
        >
          <QrCode className="h-4 w-4" />
        </button>
      )}
      {showScanner && <QrScannerModal onClose={() => setShowScanner(false)} />}
    </form>
  );
}

export function Topbar({ title }: { title?: string }) {
  const { data: session } = useSession();
  const { openSidebar } = useShell();
  const tNav = useTranslations("nav");

  const displayName = session?.user?.name || session?.user?.username || tNav("userFallback");

  return (
    <header className="h-14 lg:h-16 bg-white dark:bg-gray-900 border-b border-stone-200 dark:border-gray-800 sticky top-0 z-30 grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 lg:px-6">
      {/* Left: hamburger + title */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={openSidebar}
          className="lg:hidden p-2 -ms-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0"
          aria-label={tNav("openMenu")}
        >
          <Menu className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </button>
        {title && (
          <h1 className="text-base lg:text-lg font-semibold text-gray-900 dark:text-white truncate hidden sm:block">{title}</h1>
        )}
      </div>

      {/* Centre: global search */}
      <div className="flex justify-center">
        <GlobalSearch />
      </div>

      {/* Right: controls */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <PwaInstallButton />
        <ThemeToggle />
        <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center hidden sm:flex">
          <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        </div>
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300 hidden lg:block" suppressHydrationWarning>
          {displayName}
        </span>
      </div>
    </header>
  );
}
