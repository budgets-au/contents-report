"use client";
import { refreshNavCounts } from "@/lib/nav-counts";
import Image from "next/image";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package, Trash2, CheckSquare, Square, Camera, Check, X, Loader2, ChevronDown, MapPin } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import { Button } from "@/components/ui/button";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { toast } from "@/components/ui/toast";
import { EmptyState } from "@/components/ui/empty-state";
import { PhotoModal } from "@/components/worklist/photo-modal";
import { LocalDate } from "@/components/ui/local-date";
import type { WorklistPhoto } from "@prisma/client";
import { useTranslations } from "next-intl";

interface WorklistViewProps {
  photos: WorklistPhoto[];
  initialTotal: number;
  locations: string[];
  currentLocation: string;
}

export function WorklistView({ photos: initialPhotos, initialTotal, locations, currentLocation }: WorklistViewProps) {
  const t = useTranslations("worklist");
  const tNav = useTranslations("nav");
  const tFields = useTranslations("fields");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [photos, setPhotos] = useState(initialPhotos);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const hasMore = photos.length < total;

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [modalUrl, setModalUrl] = useState<string | null>(null);

  // Reset on prop change
  useEffect(() => {
    setPhotos(initialPhotos);
    setTotal(initialTotal);
    setPage(1);
    setLoadMoreError(false);
  }, [initialPhotos, initialTotal]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    setLoadMoreError(false);
    const nextPage = page + 1;
    const params = new URLSearchParams();
    params.set("page", String(nextPage));
    params.set("limit", "20");
    if (currentLocation) params.set("location", currentLocation);
    try {
      const res = await fetch(`/api/worklist?${params.toString()}`);
      if (!res.ok) { setLoadMoreError(true); return; }
      const data = await res.json();
      setPhotos((prev) => [...prev, ...data.items]);
      setTotal(data.total);
      setPage(nextPage);
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, page, currentLocation]);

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

  function handleLocationChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "__all__") params.delete("location");
    else params.set("location", value);
    startTransition(() => router.push(`/worklist?${params.toString()}`));
  }

  // Group by location
  const grouped = photos.reduce<Record<string, WorklistPhoto[]>>((acc, p) => {
    const key = p.location ?? t("noRoomSelected");
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  const selectedPhotos = photos.filter((p) => selected.has(p.id));
  const selectedLocation = selectedPhotos.length > 0
    ? (selectedPhotos[0].location ?? "")
    : "";
  const selectedPropertyId = selectedPhotos.length > 0
    ? (selectedPhotos[0].propertyId ?? "")
    : "";

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  }

  async function selectAll(locationKey: string) {
    setLoading(true);
    try {
      if (currentLocation) {
        // Location filter active — all IDs in the response belong to this group
        const params = new URLSearchParams({ idsOnly: "true", location: currentLocation });
        const res = await fetch(`/api/worklist?${params.toString()}`);
        if (!res.ok) { setLoadMoreError(true); return; }
        const data = await res.json();
        if (Array.isArray(data.ids)) {
          setSelected((prev) => {
            const next = new Set(prev);
            data.ids.forEach((id: string) => next.add(id));
            return next;
          });
        }
      } else {
        // All locations visible — need full photo objects to know which group each belongs to
        const params = new URLSearchParams({ page: "1", limit: String(total) });
        const res = await fetch(`/api/worklist?${params.toString()}`);
        if (!res.ok) { setLoadMoreError(true); return; }
        const data = await res.json();
        const allPhotos = data.items;
        setPhotos(allPhotos);
        setTotal(data.total);
        setPage(Math.ceil(data.total / 20));
        setSelected((prev) => {
          const next = new Set(prev);
          allPhotos
            .filter((p: WorklistPhoto) => (p.location ?? t("noRoomSelected")) === locationKey)
            .forEach((p: WorklistPhoto) => next.add(p.id));
          return next;
        });
      }
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoading(false);
    }
  }

  function deselectAll(groupPhotos: WorklistPhoto[]) {
    setSelected((prev) => {
      const next = new Set(prev);
      groupPhotos.forEach((p) => next.delete(p.id));
      return next;
    });
  }

  async function deleteSelected() {
    setConfirmDelete(false);
    setDeletingBatch(true);
    try {
      const res = await fetch("/api/worklist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      if (res.ok) {
        const { deleted } = await res.json();
        setPhotos((prev) => prev.filter((p) => !selected.has(p.id)));
        setSelected(new Set());
        toast(t("photosRemoved", { count: deleted }));
        refreshNavCounts();
      } else {
        toast(t("removeFailed"), "destructive");
      }
    } catch {
      toast(t("removeFailed"), "destructive");
    } finally {
      setDeletingBatch(false);
    }
  }

  function handleCardClick(photo: WorklistPhoto) {
    const params = new URLSearchParams({ worklist: photo.id });
    if (photo.location) params.set("location", photo.location);
    if (photo.propertyId) params.set("propertyId", photo.propertyId);
    const idx = photos.findIndex((p) => p.id === photo.id);
    const remaining = idx >= 0 ? photos.slice(idx + 1) : [];
    if (remaining.length > 0) params.set("queue", remaining.map((p) => p.id).join(","));
    router.push(`/assets/new/item?${params.toString()}`);
  }

  function buildUrl() {
    const ids = Array.from(selected).join(",");
    const base = "/assets/new/item";
    const params = new URLSearchParams({ worklist: ids });
    if (selectedLocation) params.set("location", selectedLocation);
    if (selectedPropertyId) params.set("propertyId", selectedPropertyId);
    return `${base}?${params.toString()}`;
  }

  if (photos.length === 0 && !loading) {
    return (
      <EmptyState
        icon={Camera}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={
          <Button onClick={() => router.push("/worklist/capture")}>
            <Camera className="w-4 h-4 me-2" /> {t("capturePhotos")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      {modalUrl && <PhotoModal url={modalUrl} onClose={() => setModalUrl(null)} />}
      {/* Action bar: selection actions, or Capture when nothing is selected */}
      {selected.size > 0 && (
        <ActionBar
          label={tActions("toolbar")}
          panel={
            confirmDelete ? (
              <div className="p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("removeSelectedConfirm", { count: selected.size })}
                </p>
                <div className="flex gap-2">
                  <Button
                    onClick={deleteSelected}
                    disabled={deletingBatch}
                    className="flex-1 h-10 bg-red-600 hover:bg-red-700 text-white border-0"
                  >
                    {deletingBatch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    {tCommon("remove")}
                  </Button>
                  <Button onClick={() => setConfirmDelete(false)} variant="outline" className="flex-1 h-10">
                    {tCommon("cancel")}
                  </Button>
                </div>
              </div>
            ) : null
          }
        >
          <ActionBarButton
            tone="danger"
            icon={Trash2}
            label={tActions("delete")}
            active={confirmDelete}
            busy={deletingBatch}
            onClick={() => setConfirmDelete((c) => !c)}
            disabled={deletingBatch}
          />
          <ActionBarButton icon={X} label={tActions("clear")} title={t("clearSelection")} onClick={() => { setSelected(new Set()); setConfirmDelete(false); }} />
          <ActionBarButton tone="primary" icon={Package} label={tActions("addItem")} title={tNav("addAsset")} badge={selected.size} onClick={() => router.push(buildUrl())} />
        </ActionBar>
      )}
      {selected.size === 0 && (
        <ActionBar label={tActions("toolbar")}>
          <ActionBarButton tone="primary" icon={Camera} label={tActions("capture")} title={t("capturePhotos")} href="/worklist/capture" />
        </ActionBar>
      )}

      {/* Location selector */}
      {locations.length > 0 && (
        <div className="flex items-center gap-2 text-base mb-6">
          <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-gray-500 dark:text-gray-300">{tFields("room")}</span>
          <Select.Root value={currentLocation || "__all__"} onValueChange={handleLocationChange}>
            <Select.Trigger className="flex items-center gap-1 font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none">
              <Select.Value>
                {currentLocation
                  ? <span>{currentLocation}</span>
                  : <span className="text-gray-400 dark:text-gray-500 font-normal">{t("filterAllShort")}</span>
                }
              </Select.Value>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="popper" sideOffset={4} className="z-50 min-w-[160px] max-w-[240px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden">
                <Select.Viewport className="p-1">
                  <Select.Item value="__all__" className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none">
                    <Select.ItemText>{t("filterRoomAll")}</Select.ItemText>
                  </Select.Item>
                  {locations.map((loc) => (
                    <Select.Item key={loc} value={loc} className="flex items-center px-3 py-2 text-sm rounded-md cursor-pointer text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700 select-none">
                      <Select.ItemText>{loc}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      )}

      {/* Groups */}
      {Object.entries(grouped).map(([location, groupPhotos]) => {
        const allSelected = !hasMore && groupPhotos.length > 0 && groupPhotos.every((p) => selected.has(p.id));
        return (
          <div key={location}>
            {/* Group header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-gray-900 dark:text-white">{location}</h2>
                <span className="text-xs text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 rounded-full px-2 py-0.5">
                  {groupPhotos.length}
                </span>
              </div>
              <button
                onClick={() => allSelected ? deselectAll(groupPhotos) : selectAll(location)}
                className="flex items-center gap-1 text-xs text-blue-600 font-medium"
              >
                {allSelected
                  ? <><CheckSquare className="w-3.5 h-3.5" /> {t("deselectAll")}</>
                  : <><Square className="w-3.5 h-3.5" /> {t("selectAll")}</>}
              </button>
            </div>

            {/* Photo list */}
            <div className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
              {groupPhotos.map((photo) => {
                const isSelected = selected.has(photo.id);
                return (
                  <div
                    key={photo.id}
                    onClick={() => handleCardClick(photo)}
                    className={`flex items-stretch min-h-[80px] cursor-pointer transition-all select-none ${
                      isSelected
                        ? "bg-blue-100 dark:bg-blue-900/50"
                        : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
                    }`}
                  >
                    {/* Thumbnail */}
                    <div
                      className="relative w-20 overflow-hidden bg-gray-100 dark:bg-gray-700 flex-shrink-0 self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700"
                      onClick={(e) => { e.stopPropagation(); setModalUrl(photo.url); }}
                    >
                      <Image fill src={photo.url} alt={photo.location ? t("photoAltRoom", { room: photo.location }) : t("photoAlt")} className="object-cover" sizes="80px" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{photo.location ?? tFields("noRoom")}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                        <LocalDate date={photo.createdAt} showTime />
                      </p>
                    </div>

                    {/* Checkbox */}
                    <div
                      className="flex items-center justify-center w-8 flex-shrink-0 self-center"
                      onClick={(e) => { e.stopPropagation(); toggleSelect(photo.id); }}
                    >
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                        isSelected ? "bg-blue-600 border-blue-600" : "border-gray-300 dark:border-gray-600"
                      }`}>
                        {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Bottom hints */}
      <div className="text-xs text-gray-400 dark:text-gray-500 text-center pb-2 space-y-1">
        <p>{t("tapToCreate")}</p>
        <p>{t("selectMultipleHint")}</p>
      </div>

      <div ref={sentinelRef} className="h-1" />
      {loading && (
        <div className="flex justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" aria-label={t("loadingWorklist")} role="status" />
        </div>
      )}
      {loadMoreError && (
        <p className="text-center text-sm text-red-500 py-4">
          {t.rich("loadMoreFailed", { retry: (chunks) => <button onClick={loadMore} className="underline">{chunks}</button> })}
        </p>
      )}
    </div>
  );
}
