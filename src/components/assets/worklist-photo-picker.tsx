"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check, Images, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ActionBarButton } from "@/components/ui/action-bar";

export type PickedWorklistPhoto = { id: string; url: string; filename: string };

type WorklistItem = PickedWorklistPhoto & { location: string | null; createdAt: string };

/**
 * "Worklist" action-bar button + gallery dialog for the item editor: adds photos
 * that are still on the worklist to the item being edited. Picked photos are
 * attached (and leave the worklist) when the item is saved — the forms send
 * them to /api/worklist/attach like photos the item was created from.
 * Renders nothing when there are no worklist photos left to add.
 */
export function WorklistPhotoPicker({
  excludeIds,
  preferredLocation,
  onAdd,
}: {
  /** Worklist photo ids already on the item (not offered again). */
  excludeIds: string[];
  /** The item's room: its photos are listed first. */
  preferredLocation?: string | null;
  onAdd: (photos: PickedWorklistPhoto[]) => void;
}) {
  const t = useTranslations("worklistPicker");
  const tFields = useTranslations("fields");
  const tCommon = useTranslations("common");
  const tActions = useTranslations("actions");
  const [total, setTotal] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<WorklistItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  // Cheap count so the button only shows when there's something to pick.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/worklist?limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d && typeof d.total === "number") setTotal(d.total); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/worklist?limit=500");
      if (!res.ok) throw new Error();
      const d = await res.json();
      setItems(Array.isArray(d.items) ? d.items : []);
      if (typeof d.total === "number") setTotal(d.total);
    } catch {
      setError(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  function openPicker() {
    setSelected([]);
    setOpen(true);
    load();
  }

  const excluded = useMemo(() => new Set(excludeIds), [excludeIds]);
  const available = useMemo(() => (items ?? []).filter((p) => !excluded.has(p.id)), [items, excluded]);

  // Group by room; the item's own room first, "no location" last.
  const groups = useMemo(() => {
    const map = new Map<string, WorklistItem[]>();
    for (const p of available) {
      const key = p.location ?? "";
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    const pref = (preferredLocation ?? "").trim().toLowerCase();
    return Array.from(map.entries()).sort(([a], [b]) => {
      const rank = (k: string) => (k && k.toLowerCase() === pref ? 0 : k ? 1 : 2);
      return rank(a) - rank(b) || a.localeCompare(b);
    });
  }, [available, preferredLocation]);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function add() {
    const byId = new Map(available.map((p) => [p.id, p]));
    const picked = selected.map((id) => byId.get(id)).filter((p): p is WorklistItem => !!p);
    if (picked.length > 0) onAdd(picked.map(({ id, url, filename }) => ({ id, url, filename })));
    setOpen(false);
  }

  if (total === null || total - excludeIds.length <= 0) return null;

  return (
    <>
      <ActionBarButton icon={Images} label={tActions("worklist")} title={t("button")} badge={total - excludeIds.length} onClick={openPicker} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col gap-4 p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-[8rem] overflow-y-auto -mx-1 px-1 space-y-4">
            {loading && (
              <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>
            )}
            {!loading && error && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400 text-center py-6">{error}</p>
            )}
            {!loading && !error && items && available.length === 0 && (
              <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-10">{t("empty")}</p>
            )}
            {!loading && !error && groups.map(([room, photos]) => (
              <section key={room || "__none__"}>
                <h3 className="text-xs font-medium uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2">
                  {room || tFields("noRoom")} <span className="normal-case">· {photos.length}</span>
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {photos.map((p) => {
                    const on = selected.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        aria-label={room || tFields("noRoom")}
                        onClick={() => toggle(p.id)}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 bg-gray-100 dark:bg-gray-700 transition-all ${
                          on ? "border-blue-600 ring-2 ring-blue-600/30" : "border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-700"
                        }`}
                      >
                        <Image fill src={p.url} alt="" className="object-cover" sizes="(min-width: 640px) 160px, 33vw" />
                        <span
                          className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center border-2 ${
                            on ? "bg-blue-600 border-blue-600" : "bg-black/30 border-white/80"
                          }`}
                        >
                          {on && <Check className="w-3.5 h-3.5 text-white" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{tCommon("cancel")}</Button>
            <Button type="button" onClick={add} disabled={selected.length === 0}>
              {selected.length > 0 ? t("addCount", { count: selected.length }) : t("add")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
