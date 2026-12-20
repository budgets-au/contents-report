"use client";
import Image from "next/image";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ImageOff, QrCode, Trash2, Loader2, Printer } from "lucide-react";
import { PhotoModal } from "@/components/worklist/photo-modal";
import QRCodeSVG from "react-qr-code";
import type { AssetImage } from "@prisma/client";
import { useTranslations } from "next-intl";

type GalleryItem =
  | { type: "image"; image: AssetImage }
  | { type: "qr"; assetId: string };

function QrMainView({ assetId }: { assetId: string }) {
  const [qrValue, setQrValue] = useState("");

  useEffect(() => {
    setQrValue(`${window.location.origin}/assets/${assetId}`);
  }, [assetId]);

  return (
    <div className="flex items-center justify-center h-full">
      {qrValue && (
        <div className="bg-white p-3 rounded-xl border border-gray-200 dark:border-gray-600">
          <QRCodeSVG id={`qr-gallery-${assetId}`} value={qrValue} size={140} />
        </div>
      )}
    </div>
  );
}

function QrThumbnail({ assetId, active }: { assetId: string; active: boolean }) {
  const [qrValue, setQrValue] = useState("");

  useEffect(() => {
    setQrValue(`${window.location.origin}/assets/${assetId}`);
  }, [assetId]);

  return (
    <div className={`w-full h-full flex items-center justify-center bg-white dark:bg-gray-800 border-2 rounded-lg transition-colors ${active ? "border-blue-500" : "border-transparent"}`}>
      {qrValue
        ? <QRCodeSVG value={qrValue} size={48} />
        : <QrCode className="w-6 h-6 text-gray-400" />
      }
    </div>
  );
}

export function ImageGallery({ images, assetName, qrCodeAssetId }: { images: AssetImage[]; assetName: string; qrCodeAssetId?: string }) {
  const t = useTranslations("assets");
  const [current, setCurrent] = useState(0);
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [qrEnabled, setQrEnabled] = useState(!!qrCodeAssetId);
  const [qrPrefEnabled, setQrPrefEnabled] = useState(false);
  const [removingQr, setRemovingQr] = useState(false);

  useEffect(() => {
    setQrPrefEnabled(localStorage.getItem("pref_enable_qr_codes") === "1");
  }, []);

  async function removeQr() {
    if (!qrCodeAssetId) return;
    setRemovingQr(true);
    const res = await fetch(`/api/assets/${qrCodeAssetId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrCode: false }),
    });
    if (res.ok) {
      setQrEnabled(false);
      setCurrent(c => Math.min(c, images.length - 1));
    }
    setRemovingQr(false);
  }

  const items: GalleryItem[] = [
    ...images.map(image => ({ type: "image" as const, image })),
    ...(qrEnabled && qrPrefEnabled && qrCodeAssetId ? [{ type: "qr" as const, assetId: qrCodeAssetId }] : []),
  ];

  const safeIndex = Math.min(current, Math.max(0, items.length - 1));
  const activeItem = items[safeIndex];

  if (items.length === 0) {
    return (
      <div className="h-40 bg-gray-100 dark:bg-gray-800 rounded-xl flex flex-col items-center justify-center gap-2 text-gray-400 dark:text-gray-500">
        <ImageOff className="w-10 h-10" />
        <span className="text-sm">{t("images.noPhotos")}</span>
      </div>
    );
  }

  const imageUrls = items.filter((i) => i.type === "image").map((i) => (i as { type: "image"; image: AssetImage }).image.url);

  return (
    <div className="space-y-3">
      {modalIndex !== null && (
        <PhotoModal images={imageUrls} initialIndex={modalIndex} onClose={() => setModalIndex(null)} />
      )}

      {/* Main view */}
      <div className={`relative h-40 lg:h-72 rounded-xl overflow-hidden ${activeItem?.type === "image" ? "cursor-zoom-in" : ""}`}>
        {activeItem?.type === "image" ? (
          <Image
            fill
            src={activeItem.image.url}
            alt={activeItem.image.altText ?? assetName}
            className="object-contain"
            sizes="(max-width: 1024px) 100vw, 50vw"
            priority={safeIndex === 0}
            onClick={() => setModalIndex(imageUrls.indexOf(activeItem.image.url))}
          />
        ) : activeItem?.type === "qr" ? (
          <QrMainView assetId={activeItem.assetId} />
        ) : null}

        {activeItem?.type === "qr" && (
          <>
            <Link
              href={`/assets/${activeItem.assetId}/qr`}
              className="absolute top-3 start-3 flex items-center gap-1.5 text-xs text-white bg-black/40 hover:bg-black/60 rounded-md px-2 py-1 transition-colors"
              aria-label={t("gallery.printLabel")}
            >
              <Printer className="w-3.5 h-3.5" />
              {t("gallery.printLabel")}
            </Link>
            <button
              onClick={removeQr}
              disabled={removingQr}
              className="absolute top-3 end-3 flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 bg-black/40 hover:bg-black/60 rounded-md px-2 py-1 transition-colors drop-shadow disabled:opacity-50"
              aria-label={t("gallery.deleteQr")}
            >
              {removingQr ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              {t("gallery.deleteLabel")}
            </button>
          </>
        )}

        {items.length > 1 && (
          <>
            <button
              onClick={() => setCurrent((c) => (c - 1 + items.length) % items.length)}
              className="absolute start-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center transition-colors shadow bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20"
            >
              <ChevronLeft className="w-5 h-5 text-gray-800 dark:text-gray-100 rtl:rotate-180" />
            </button>
            <button
              onClick={() => setCurrent((c) => (c + 1) % items.length)}
              className="absolute end-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center transition-colors shadow bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20"
            >
              <ChevronRight className="w-5 h-5 text-gray-800 dark:text-gray-100 rtl:rotate-180" />
            </button>
            <div className="absolute bottom-3 end-3 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
              {t("images.counter", { current: safeIndex + 1, total: items.length })}
            </div>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {items.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {items.map((item, i) => (
            <button
              key={item.type === "image" ? item.image.id : "qr"}
              onClick={() => setCurrent(i)}
              className="relative flex-shrink-0 w-16 h-16"
            >
              {item.type === "image" ? (
                <div className={`relative w-full h-full rounded-lg overflow-hidden border-2 transition-colors ${i === safeIndex ? "border-blue-500" : "border-transparent"}`}>
                  <Image fill src={item.image.url} alt={t("photoAltN", { name: assetName, n: i + 1 })} className="object-cover" sizes="64px" />
                </div>
              ) : (
                <QrThumbnail assetId={item.assetId} active={i === safeIndex} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
