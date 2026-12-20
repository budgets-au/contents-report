"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Package,
  FileText,
  Settings,
  LogOut,
  Shield,
  PlusCircle,
  X,
  Camera,
  BookOpen,
  ShieldCheck,
  ClipboardCheck,
  Coffee,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { InventoryPanel, type InventoryOption } from "./inventory-panel";
import { useNavCounts } from "@/lib/nav-counts";
import { useEffect, useState } from "react";
import { APP_RELEASE, SUPPORT_URL, compareSemver, releaseUrl } from "@/lib/release";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  isAdmin?: boolean;
  inventories?: InventoryOption[] | null;
  activeInventory?: string | null;
}

export function Sidebar({ open, onClose, isAdmin = false, inventories = null, activeInventory = null }: SidebarProps) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const counts = useNavCounts();

  const navItems = [
    { href: "/assets", label: tNav("assets"), icon: Package, count: counts?.items, countTitle: tCommon("itemCount", { count: counts?.items ?? 0 }) },
    { href: "/worklist", label: tNav("worklist"), icon: Camera, count: counts?.worklist, countTitle: tNav("worklistCount", { count: counts?.worklist ?? 0 }), attention: true },
    { href: "/audits", label: tNav("audits"), icon: ClipboardCheck },
    { href: "/report", label: tNav("report"), icon: FileText },
    { href: "/guide", label: tNav("guide"), icon: BookOpen },
    { href: "/settings", label: tNav("settings"), icon: Settings },
    ...(isAdmin ? [{ href: "/admin", label: tNav("admin"), icon: ShieldCheck }] : []),
  ];

  const content = (
    <aside className="h-full w-64 bg-[#1e2d40] text-white flex flex-col">
      {/* Logo */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-[#2a3f58]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-bold">{tCommon("appName")}</span>
        </div>
        {/* Close button — mobile only */}
        <button
          onClick={onClose}
          className="lg:hidden p-1 rounded-lg text-[#7a9bb5] hover:text-white hover:bg-[#27384f] transition-colors"
          aria-label={tNav("closeMenu")}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Inventory: active one; admins can switch / create */}
      <InventoryPanel inventories={inventories} activeLabel={activeInventory} onNavigate={onClose} />

      {/* Add Asset button */}
      <div className="px-4 py-4">
        <Link
          href="/assets/new"
          onClick={onClose}
          className="flex items-center gap-2 w-full bg-blue-600 hover:bg-blue-500 text-white rounded-lg px-4 py-3 text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          {tNav("addAsset")}
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-4 space-y-1">
        {navItems.map(({ href, label, icon: Icon, ...item }) => {
          const count = "count" in item ? item.count : undefined;
          const isActive = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
          return (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors",
              isActive
                ? "bg-[#27384f] text-white"
                : "text-[#7a9bb5] hover:text-white hover:bg-[#27384f]"
            )}
          >
            <Icon className="w-5 h-5" />
            <span className="flex-1">{label}</span>
            {count !== undefined && (
              <span
                title={"countTitle" in item ? item.countTitle : undefined}
                className={cn(
                  "min-w-6 rounded-md px-2 py-0.5 text-center text-xs font-semibold tabular-nums",
                  "attention" in item && item.attention && count > 0
                    ? "bg-blue-600 text-white"
                    : isActive ? "bg-white/15 text-white" : "bg-white/10 text-[#a9c0d4]"
                )}
              >
                {count > 999 ? "999+" : count}
              </span>
            )}
          </Link>
          );
        })}
      </nav>

      {/* Support link and the running version (with a link to a newer release when there is one) */}
      <div className="px-4 pb-3 pt-2 flex flex-col items-center gap-1.5">
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs text-[#7a9bb5] hover:text-amber-400 transition-colors"
        >
          <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
          {tNav("buyCoffee")}
        </a>
        <VersionFooter />
      </div>

      {/* Sign out */}
      <div className="px-4 pb-6 border-t border-[#2a3f58] pt-4">
        <button
          onClick={() => {
            ["theme", "pref_show_identify_button", "pref_auto_identify", "pref_worklist_auto_advance", "pref_show_ai_price_search", "pref_enable_qr_codes", "av-tag-colors"].forEach(k => localStorage.removeItem(k));
            signOut({ callbackUrl: "/login" });
          }}
          className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-[#7a9bb5] hover:text-white hover:bg-[#27384f] transition-colors w-full"
        >
          <LogOut className="w-5 h-5" />
          {tCommon("signOut")}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop: always-visible fixed sidebar */}
      <div className="hidden lg:block fixed start-0 top-0 h-full w-64 z-40">
        {content}
      </div>

      {/* Mobile: slide-in drawer with backdrop */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          {/* Drawer */}
          <div className="relative w-64 flex-shrink-0 animate-in slide-in-from-left rtl:slide-in-from-right duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
}

function VersionFooter() {
  const t = useTranslations("nav");
  const [latest, setLatest] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const check = () =>
      fetch("/api/version-check")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { latest?: string | null } | null) => { if (!cancelled) setLatest(d?.latest ?? null); })
        .catch(() => {});
    check();
    const id = setInterval(check, 60 * 60 * 1000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  const hasUpdate = !!latest && compareSemver(APP_RELEASE, latest) < 0;
  return (
    <div className="text-center text-[10px] tracking-wider tabular-nums leading-relaxed">
      <a
        href={releaseUrl(APP_RELEASE)}
        target="_blank"
        rel="noopener noreferrer"
        title={t("releaseNotes")}
        className="text-[#5d7a94] hover:text-white transition-colors"
      >
        v{APP_RELEASE}
      </a>
      {hasUpdate && (
        <a
          href={releaseUrl(latest)}
          target="_blank"
          rel="noopener noreferrer"
          title={t("releaseNotesFor", { version: latest })}
          className="block text-emerald-400 hover:text-emerald-300 transition-colors"
        >
          {t("newRelease")}
        </a>
      )}
    </div>
  );
}
