"use client";
import { refreshNavCounts } from "@/lib/nav-counts";
import Image from "next/image";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MapPin, X, Loader2, Check, Minus, Tag, Trash2, Layers, Building2, Lock, QrCode } from "lucide-react";
import { formatCurrency, CATEGORY_ICONS } from "@/lib/utils";
import { tagColor } from "@/lib/tag-colors";
import { parseTags } from "@/lib/tags";
import { Button } from "@/components/ui/button";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { toast } from "@/components/ui/toast";
import { PhotoModal } from "@/components/worklist/photo-modal";
import type { Asset, AssetImage } from "@prisma/client";

type AssetWithImage = Asset & { images: AssetImage[]; property?: { name: string } | null };
type ListCtx = { search?: string; category?: string; location?: string; tag?: string; sort?: string; property?: string };
type PropertyOption = { id: string; name: string };

function ctxParams(ctx: ListCtx): string {
  const p = new URLSearchParams();
  if (ctx.search)   p.set("search", ctx.search);
  if (ctx.category) p.set("category", ctx.category);
  if (ctx.location) p.set("location", ctx.location);
  if (ctx.tag)      p.set("tag", ctx.tag);
  if (ctx.sort)     p.set("sort", ctx.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

const PAGE_SIZE = 20;

export function AssetList({
  assets: initialAssets,
  total: initialTotal,
  listCtx = {},
  properties = [],
  currency = "AUD",
  locale,
}: {
  assets: AssetWithImage[];
  total: number;
  listCtx?: ListCtx;
  properties?: PropertyOption[];
  currency?: string;
  locale?: string;
}) {
  const router = useRouter();
  const t = useTranslations('assets');
  const tFields = useTranslations("fields");
  const tCommon = useTranslations('common');
  const tActions = useTranslations('actions');
  const [assets, setAssets] = useState<AssetWithImage[]>(initialAssets);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const hasMore = assets.length < total;

  // Reset when filters change
  useEffect(() => {
    setAssets(initialAssets);
    setTotal(initialTotal);
    setPage(1);
    setLoadMoreError(false);
  }, [initialAssets, initialTotal]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    setLoadMoreError(false);
    const nextPage = page + 1;
    const params = new URLSearchParams();
    params.set("page", String(nextPage));
    params.set("limit", String(PAGE_SIZE));
    if (listCtx.search)    params.set("search", listCtx.search);
    if (listCtx.category)  params.set("category", listCtx.category);
    if (listCtx.location)  params.set("location", listCtx.location);
    if (listCtx.tag)       params.set("tag", listCtx.tag);
    if (listCtx.sort)      params.set("sort", listCtx.sort);
    if (listCtx.property)  params.set("propertyId", listCtx.property);

    try {
      const res = await fetch(`/api/assets?${params.toString()}`);
      if (!res.ok) { setLoadMoreError(true); return; }
      const data = await res.json();
      setAssets((prev) => [...prev, ...data.assets]);
      setTotal(data.total);
      setPage(nextPage);
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, page, listCtx]);

  // IntersectionObserver to trigger load
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMore(); },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore]);

  // Multi-select state
  const [modalUrl, setModalUrl] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selecting = selected.size > 0;
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationOptions, setLocationOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [tagOpen, setTagOpen] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [savingTag, setSavingTag] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tagError, setTagError] = useState("");
  const [tagActiveIndex, setTagActiveIndex] = useState(-1);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categories, setCategories] = useState<{ name: string; icon: string }[]>([]);
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [propertyOpen, setPropertyOpen] = useState(false);
  const [savingProperty, setSavingProperty] = useState(false);
  const [propertyError, setPropertyError] = useState("");
  function exitSelect() {
    setSelected(new Set());
    setLocationOpen(false);
    setTagOpen(false);
    setCategoryOpen(false);
    setPropertyOpen(false);
    setConfirmDelete(false);
  }

  async function deleteSelected() {
    setConfirmDelete(false);
    setDeleting(true);
    try {
      const res = await fetch("/api/assets/batch", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(d.error ?? tCommon("deleteFailed"), "destructive");
        return;
      }
      const count = d.deleted ?? selected.size;
      setAssets((prev) => prev.filter((a) => !selected.has(a.id)));
      setTotal((prev) => prev - count);
      exitSelect();
      toast(t("list.deleted", { count }));
      refreshNavCounts();
    } finally {
      setDeleting(false);
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      if (next.size === 0) { setLocationOpen(false); setTagOpen(false); setCategoryOpen(false); }
      return next;
    });
  }

  const allSelected = total > 0 && selected.size === total;
  const someSelected = selected.size > 0 && !allSelected;
  const [selectingAll, setSelectingAll] = useState(false);

  async function toggleSelectAll() {
    if (selected.size > 0) {
      setSelected(new Set());
      return;
    }
    setSelectingAll(true);
    try {
      const params = new URLSearchParams();
      params.set("idsOnly", "true");
      if (listCtx.search)   params.set("search", listCtx.search);
      if (listCtx.category) params.set("category", listCtx.category);
      if (listCtx.location) params.set("location", listCtx.location);
      if (listCtx.tag)      params.set("tag", listCtx.tag);
      if (listCtx.property) params.set("propertyId", listCtx.property);
      const res = await fetch(`/api/assets?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.ids)) setSelected(new Set(data.ids));
      }
    } finally {
      setSelectingAll(false);
    }
  }

  async function applyLocation(location: string) {
    setSavingLocation(true);
    setLocationError("");
    try {
      const res = await fetch("/api/assets/batch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected), location }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? t("list.failedRoom"));
      }
      exitSelect();
      router.refresh();
      toast(t("list.roomUpdated", { count: selected.size }));
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : tCommon("updateFailed"));
    } finally {
      setSavingLocation(false);
    }
  }

  useEffect(() => {
    if (locationOpen && listCtx.property) {
      setLoadingLocations(true);
      fetch(`/api/locations?propertyId=${encodeURIComponent(listCtx.property)}`)
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) setLocationOptions(d); })
        .catch(() => {})
        .finally(() => setLoadingLocations(false));
    }
  }, [locationOpen, listCtx.property]);

  async function applyTag(tag: string) {
    const clean = tag.trim().toLowerCase();
    if (!clean) return;
    setSavingTag(true);
    setTagError("");
    try {
      const res = await fetch("/api/assets/batch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected), addTag: clean }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? t("list.failedTag"));
      }
      exitSelect();
      router.refresh();
      toast(t("list.tagAdded", { tag: clean, count: selected.size }));
    } catch (err) {
      setTagError(err instanceof Error ? err.message : t("list.failedTag"));
    } finally {
      setSavingTag(false);
    }
  }

  useEffect(() => {
    if (tagOpen) {
      fetch("/api/assets/tags")
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) setTagSuggestions(Array.from(new Set(d as string[]))); })
        .catch(() => {});
    }
  }, [tagOpen]);

  useEffect(() => {
    if (categoryOpen && categories.length === 0) {
      fetch("/api/categories")
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) setCategories(d); })
        .catch(() => {});
    }
  }, [categoryOpen, categories.length]);

  async function applyCategory(category: string) {
    setSavingCategory(true);
    setCategoryError("");
    try {
      const res = await fetch("/api/assets/batch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected), category }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? t("list.failedCategory"));
      }
      const count = selected.size;
      setAssets((prev) => prev.map((a) => selected.has(a.id) ? { ...a, category } : a));
      exitSelect();
      router.refresh();
      toast(t("list.categoryUpdated", { count }));
    } catch (err) {
      setCategoryError(err instanceof Error ? err.message : tCommon("updateFailed"));
    } finally {
      setSavingCategory(false);
    }
  }

  async function applyProperty(propertyId: string | null) {
    setSavingProperty(true);
    setPropertyError("");
    try {
      const res = await fetch("/api/assets/batch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected), propertyId }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? t("list.failedLocation"));
      }
      const count = selected.size;
      exitSelect();
      router.refresh();
      toast(t("list.locationUpdated", { count }));
    } catch (err) {
      setPropertyError(err instanceof Error ? err.message : tCommon("updateFailed"));
    } finally {
      setSavingProperty(false);
    }
  }

  useEffect(() => { setTagActiveIndex(-1); }, [tagInput]);

  useEffect(() => {
    if (selected.size === 0 && locationOpen) setLocationOpen(false);
  }, [selected.size, locationOpen]);

  return (
    <div className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
      {modalUrl && <PhotoModal url={modalUrl} onClose={() => setModalUrl(null)} />}

      {/* Count row + select-all */}
      <div className="flex items-center justify-between py-2 px-1">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {listCtx.search ? t("countMatching", { count: total, search: listCtx.search }) : tCommon("itemCount", { count: total })}
        </p>
        <button
          onClick={toggleSelectAll}
          aria-label={t("list.selectAll")}
          className="flex items-center justify-center w-8 h-8"
          disabled={selectingAll}
        >
          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
            allSelected || someSelected ? "bg-blue-600 border-blue-600" : "border-gray-300 dark:border-gray-600"
          }`}>
            {selectingAll && <Loader2 className="w-3 h-3 text-white animate-spin" />}
            {!selectingAll && allSelected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
            {!selectingAll && someSelected && <Minus className="w-3 h-3 text-white" strokeWidth={3} />}
          </div>
        </button>
      </div>

      {/* Asset rows */}
      {assets.map((asset) => {
        const isSelected = selected.has(asset.id);
        const assetTags = parseTags(asset.tags);
        const row = (
          <div
            className={`flex items-stretch transition-all select-none min-h-[80px] ${
              isSelected ? "bg-blue-100 dark:bg-blue-900/50" : ""
            }`}
          >
            <div
              className="relative overflow-hidden bg-gray-100 dark:bg-gray-700 flex-shrink-0 flex items-center justify-center self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700 w-20"
              onClick={(e) => {
                if (asset.images[0] && !selecting) {
                  e.preventDefault();
                  setModalUrl(asset.images[0].url);
                }
              }}
            >
              {asset.images[0] ? (
                <Image fill src={asset.images[0].url} alt={t("photoAlt", { name: asset.name })} className="object-cover" sizes="80px" />
              ) : (
                <span className="text-2xl">{CATEGORY_ICONS[asset.category] ?? "📦"}</span>
              )}
              {(asset as Asset & { qrCode?: boolean }).qrCode && (
                <Link
                  href={`/assets/${asset.id}/qr`}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-1 end-1 bg-white/80 dark:bg-gray-900/80 rounded p-0.5 hover:bg-white dark:hover:bg-gray-900 transition-colors"
                  aria-label={t("list.printQr")}
                >
                  <QrCode className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                </Link>
              )}
            </div>

            <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center">
              <p className="font-medium text-gray-900 dark:text-white truncate">
                {asset.quantity > 1 && <span className="text-gray-500 dark:text-gray-400 font-normal">{asset.quantity} × </span>}{asset.name}
              </p>
              {(asset.brand || asset.model || asset.serialNumber) && (
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {[asset.brand, asset.model].filter(Boolean).join(" ")}
                  {asset.serialNumber ? ` · ${asset.serialNumber}` : ""}
                </p>
              )}
              {(asset.property?.name || asset.location || asset.purchasePrice) && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-gray-400 dark:text-gray-500 truncate">
                    {[asset.property?.name, asset.location].filter(Boolean).join(" · ")}
                  </p>
                  {asset.purchasePrice && (
                    <span className="flex items-center gap-1 text-sm font-medium text-gray-900 dark:text-white flex-shrink-0" suppressHydrationWarning>
                      {formatCurrency((Number(asset.purchasePrice) * (asset.quantity ?? 1)).toString(), currency, locale)}
                      {asset.priceLocked && <Lock className="w-3 h-3 text-amber-500 dark:text-amber-400" />}
                    </span>
                  )}
                </div>
              )}
              {assetTags.length > 0 && (
                <div className="flex items-center gap-1 mt-1 flex-wrap">
                  {assetTags.slice(0, 3).map((tag) => {
                    const hex = tagColor(tag);
                    return (
                      <Link
                        key={tag}
                        href={`/assets?tag=${encodeURIComponent(tag)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs font-medium hover:opacity-70 transition-opacity"
                        style={{ color: hex }}
                        suppressHydrationWarning
                      >
                        {tag}
                      </Link>
                    );
                  })}
                  {assetTags.length > 3 && <span className="text-xs text-gray-400">+{assetTags.length - 3}</span>}
                </div>
              )}
            </div>

            {/* Checkbox */}
            <div
              className="flex items-center justify-center w-8 flex-shrink-0 self-center"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSelect(asset.id); }}
            >
              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                isSelected ? "bg-blue-600 border-blue-600" : "border-gray-300 dark:border-gray-600"
              }`}>
                {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
              </div>
            </div>
          </div>
        );

        return (
          <Link
            key={asset.id}
            href={`/assets/${asset.id}${ctxParams(listCtx)}`}
            onClick={(e) => { if (selecting) { e.preventDefault(); toggleSelect(asset.id); } }}
            className={`block transition-colors ${selecting ? "cursor-pointer" : "hover:bg-stone-50 dark:hover:bg-gray-800/50"}`}
          >
            {row}
          </Link>
        );
      })}

      {/* Infinite scroll sentinel */}
      <div ref={sentinelRef} className="h-4" />
      {loading && (
        <div className="divide-y divide-gray-200 dark:divide-gray-700 animate-pulse">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-stretch min-h-[80px]">
              <div className="w-20 flex-shrink-0 bg-gray-200 dark:bg-gray-700 self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700" />
              <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center gap-2">
                <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-2/5" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
              </div>
              <div className="flex items-center justify-center w-8 flex-shrink-0">
                <div className="w-5 h-5 rounded-md bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          ))}
        </div>
      )}
      {loadMoreError && (
        <div className="flex justify-center py-4">
          <button
            onClick={() => loadMore()}
            className="text-sm text-red-600 dark:text-red-400 hover:underline"
          >
            {t('list.failedLoadMore')}
          </button>
        </div>
      )}

      {/* Floating batch action bar */}
      {selecting && (
        <ActionBar
          label={tActions('toolbar')}
          panel={
            confirmDelete ? (
              <div className="p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("list.deleteConfirm", { count: selected.size })}
                </p>
                <div className="flex gap-2">
                  <Button
                    onClick={deleteSelected}
                    disabled={deleting}
                    className="flex-1 h-10 bg-red-600 hover:bg-red-700 text-white border-0"
                  >
                    {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    {tCommon("delete")}
                  </Button>
                  <Button onClick={() => setConfirmDelete(false)} variant="outline" className="flex-1 h-10">
                    {tCommon("cancel")}
                  </Button>
                </div>
              </div>
            ) : locationOpen ? (
              <div className="p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('list.setLocation', { count: selected.size })}</p>
                {locationError && <p className="text-xs text-red-600 dark:text-red-400">{locationError}</p>}
                {loadingLocations ? (
                  <div className="flex justify-center py-2"><Loader2 className="w-5 h-5 animate-spin text-gray-400" aria-label={t("list.loadingRooms")} role="status" /></div>
                ) : (
                  <div className="space-y-1">
                    <button
                      onClick={() => applyLocation("")}
                      disabled={savingLocation}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-red-300 dark:hover:border-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-sm text-gray-500 dark:text-gray-400 transition-colors text-start disabled:opacity-50"
                    >
                      <X className="w-4 h-4 flex-shrink-0" />
                      {tFields('noRoom')}
                    </button>
                    {locationOptions.map((loc) => (
                      <button
                        key={loc.id}
                        onClick={() => applyLocation(loc.name)}
                        disabled={savingLocation}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-sm text-gray-700 dark:text-gray-200 transition-colors text-start disabled:opacity-50"
                      >
                        <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{loc.name}</span>
                      </button>
                    ))}
                    {locationOptions.length === 0 && (
                      <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-2">{t('list.noLocationsForProperty')}</p>
                    )}
                  </div>
                )}
              </div>
            ) : tagOpen ? (
              <div className="p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('list.addTag', { count: selected.size })}</p>
                <div className="relative">
                  <input
                    autoFocus
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") { e.preventDefault(); setTagActiveIndex((i) => Math.min(i + 1, tagSuggestions.filter(s => s.includes(tagInput.toLowerCase())).length - 1)); }
                      else if (e.key === "ArrowUp") { e.preventDefault(); setTagActiveIndex((i) => Math.max(i - 1, -1)); }
                      else if (e.key === "Enter") { e.preventDefault(); const filtered = tagSuggestions.filter(s => s.includes(tagInput.toLowerCase())); const val = tagActiveIndex >= 0 ? filtered[tagActiveIndex] : tagInput; applyTag(val); }
                      else if (e.key === "Escape") { setTagOpen(false); }
                    }}
                    placeholder={t('list.tagPlaceholder')}
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {tagInput.trim() && tagSuggestions.filter(s => s.includes(tagInput.toLowerCase())).length > 0 && (
                    <div className="absolute bottom-full start-0 mb-1 w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden z-50 max-h-64 overflow-y-auto">
                      {tagSuggestions.filter(s => s.includes(tagInput.toLowerCase())).slice(0, 10).map((s, i) => {
                        const hex = tagColor(s);
                        return (
                          <button
                            key={s}
                            onMouseDown={(e) => { e.preventDefault(); applyTag(s); }}
                            className={`w-full text-start px-3 py-2 text-xs flex items-center gap-2 transition-colors ${i === tagActiveIndex ? "bg-gray-100 dark:bg-gray-700" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"}`}
                          >
                            <span className="font-medium" style={{ color: hex }} suppressHydrationWarning>{s}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                {tagError && <p className="text-xs text-red-600 dark:text-red-400">{tagError}</p>}
                <Button onClick={() => applyTag(tagInput)} disabled={savingTag || !tagInput.trim()} className="w-full h-10">
                  {savingTag ? <Loader2 className="w-4 h-4 animate-spin" /> : <Tag className="w-4 h-4" />}
                  {t('list.addTag', { count: selected.size })}
                </Button>
              </div>
            ) : categoryOpen ? (
              <div className="p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('list.setCategory', { count: selected.size })}</p>
                {categoryError && <p className="text-xs text-red-600 dark:text-red-400">{categoryError}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.name}
                      onClick={() => applyCategory(cat.name)}
                      disabled={savingCategory}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-sm text-gray-700 dark:text-gray-200 transition-colors text-start disabled:opacity-50"
                    >
                      <span>{cat.icon}</span>
                      <span className="truncate">{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : propertyOpen ? (
              <div className="p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('list.setProperty', { count: selected.size })}</p>
                {propertyError && <p className="text-xs text-red-600 dark:text-red-400">{propertyError}</p>}
                <div className="space-y-1">
                  {properties.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyProperty(p.id)}
                      disabled={savingProperty}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-sm text-gray-700 dark:text-gray-200 transition-colors text-start disabled:opacity-50"
                    >
                      <Building2 className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                  <button
                    onClick={() => applyProperty(null)}
                    disabled={savingProperty}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-red-300 dark:hover:border-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-sm text-gray-500 dark:text-gray-400 transition-colors text-start disabled:opacity-50"
                  >
                    <X className="w-4 h-4 flex-shrink-0" />
                    {t('list.clearProperty')}
                  </button>
                </div>
              </div>
            ) : null
          }
        >
          <ActionBarButton
            tone="danger"
            icon={Trash2}
            label={tActions('delete')}
            title={t('list.deleteSelected')}
            active={confirmDelete}
            busy={deleting}
            onClick={() => {
              if (confirmDelete) { setConfirmDelete(false); }
              else { setConfirmDelete(true); setLocationOpen(false); setTagOpen(false); setCategoryOpen(false); setPropertyOpen(false); }
            }}
            disabled={selected.size === 0 || deleting}
          />
          {properties.length > 0 && (
            <ActionBarButton
              icon={Building2}
              label={tActions('property')}
              title={t('list.setPropertyBtn')}
              active={propertyOpen}
              onClick={() => { setPropertyOpen((p) => !p); setConfirmDelete(false); setTagOpen(false); setLocationOpen(false); setCategoryOpen(false); setPropertyError(""); }}
              disabled={selected.size === 0}
            />
          )}
          <ActionBarButton
            icon={MapPin}
            label={tActions('room')}
            title={t('list.setLocationBtn')}
            active={locationOpen}
            onClick={() => { setLocationOpen((p) => !p); setConfirmDelete(false); setTagOpen(false); setCategoryOpen(false); setPropertyOpen(false); setLocationError(""); }}
            disabled={selected.size === 0 || !listCtx.property}
          />
          <ActionBarButton
            icon={Layers}
            label={tActions('category')}
            title={t('list.setCategoryBtn')}
            active={categoryOpen}
            onClick={() => { setCategoryOpen((p) => !p); setConfirmDelete(false); setTagOpen(false); setLocationOpen(false); setPropertyOpen(false); setCategoryError(""); }}
            disabled={selected.size === 0}
          />
          <ActionBarButton
            icon={Tag}
            label={tActions('tag')}
            title={t('list.addTagBtn')}
            active={tagOpen}
            onClick={() => { setTagOpen((p) => !p); setConfirmDelete(false); setLocationOpen(false); setCategoryOpen(false); setPropertyOpen(false); setTagInput(""); setTagError(""); }}
            disabled={selected.size === 0}
          />
          <ActionBarButton icon={X} label={tActions('cancel')} title={tCommon('cancel')} onClick={exitSelect} />
        </ActionBar>
      )}
    </div>
  );
}
