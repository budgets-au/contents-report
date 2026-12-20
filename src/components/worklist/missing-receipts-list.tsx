"use client";
import Image from "next/image";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { CATEGORY_ICONS } from "@/lib/utils";
import { Receipt, Loader2 } from "lucide-react";
import { PhotoModal } from "@/components/worklist/photo-modal";
import { LocalDate } from "@/components/ui/local-date";
import type { Asset, AssetImage } from "@prisma/client";
import { useTranslations } from "next-intl";

type AssetWithImage = Asset & { images: AssetImage[] };

export function MissingReceiptsList({ assets: initialAssets, initialTotal }: { assets: AssetWithImage[]; initialTotal: number }) {
  const t = useTranslations("worklist");
  const tCommon = useTranslations("common");
  const [assets, setAssets] = useState(initialAssets);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [modalUrl, setModalUrl] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const hasMore = assets.length < total;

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
    try {
      const res = await fetch(`/api/worklist/missing?type=receipts&page=${nextPage}&limit=20`);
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
  }, [loading, hasMore, page]);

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

  if (total === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 bg-green-50 dark:bg-green-950 rounded-full flex items-center justify-center mb-4">
          <Receipt className="w-7 h-7 text-green-500" />
        </div>
        <p className="text-gray-700 dark:text-gray-300 font-medium mb-1">{t("missingReceipts.allGood")}</p>
        <p className="text-sm text-gray-400 dark:text-gray-500">{t("missingReceipts.allGoodMessage")}</p>
      </div>
    );
  }

  return (
    <div>
      {modalUrl && <PhotoModal url={modalUrl} onClose={() => setModalUrl(null)} />}
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{t("missingReceipts.count", { count: total })}</p>
      <div className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
        {assets.map((asset) => (
          <Link
            key={asset.id}
            href={`/assets/${asset.id}`}
            className="flex items-stretch min-h-[80px] hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
          >
            <div
              className="relative w-20 overflow-hidden bg-gray-100 dark:bg-gray-700 flex-shrink-0 flex items-center justify-center self-stretch my-[2px] border-e-2 border-gray-200 dark:border-gray-700"
              onClick={(e) => { if (asset.images[0]) { e.preventDefault(); setModalUrl(asset.images[0].url); } }}
            >
              {asset.images[0] ? (
                <Image fill src={asset.images[0].url} alt={t("itemPhotoAlt", { name: asset.name })} className="object-cover" sizes="80px" />
              ) : (
                <span className="text-2xl">{CATEGORY_ICONS[asset.category] ?? "📦"}</span>
              )}
            </div>
            <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center">
              <p className="font-medium text-gray-900 dark:text-white truncate">{asset.name}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 truncate">
                {asset.brand ?? asset.category} · {t.rich("addedOn", { date: () => <LocalDate date={asset.createdAt} /> })}
              </p>
            </div>
          </Link>
        ))}
      </div>
      <div ref={sentinelRef} className="h-1" />
      {loading && (
        <div className="flex justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" aria-label={tCommon("loading")} role="status" />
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
