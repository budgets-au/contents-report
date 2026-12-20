"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

interface PhotoModalProps {
  url?: string;
  images?: string[];
  initialIndex?: number;
  onClose: () => void;
}

export function PhotoModal({ url, images, initialIndex = 0, onClose }: PhotoModalProps) {
  const t = useTranslations("worklist.photoModal");
  const tCommon = useTranslations("common");
  const urls = images ?? (url ? [url] : []);
  const [idx, setIdx] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isGesturing, setIsGesturing] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const lastDistRef = useRef<number | null>(null);
  const lastMidpointRef = useRef<{ x: number; y: number } | null>(null);
  const lastSingleTouchRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTapRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const scaleRef = useRef(scale);
  const translateRef = useRef(translate);
  scaleRef.current = scale;
  translateRef.current = translate;

  const resetTransform = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const navigate = useCallback((dir: 1 | -1) => {
    setIdx((i) => (i + dir + urls.length) % urls.length);
    resetTransform();
  }, [urls.length, resetTransform]);

  // Keyboard handler
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (scaleRef.current > 1) { resetTransform(); }
        else { onClose(); }
      }
      if (e.key === "ArrowRight" && urls.length > 1) navigate(1);
      if (e.key === "ArrowLeft" && urls.length > 1) navigate(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, navigate, urls.length, resetTransform]);

  // Non-passive touchmove to prevent browser pinch-zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const prevent = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    el.addEventListener("touchmove", prevent, { passive: false });
    return () => el.removeEventListener("touchmove", prevent);
  }, []);

  function getDist(t1: React.Touch, t2: React.Touch) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function getMid(t1: React.Touch, t2: React.Touch) {
    return { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
  }

  function onTouchStart(e: React.TouchEvent) {
    e.stopPropagation();
    if (e.touches.length === 2) {
      lastDistRef.current = getDist(e.touches[0], e.touches[1]);
      lastMidpointRef.current = getMid(e.touches[0], e.touches[1]);
      setIsGesturing(true);
    } else if (e.touches.length === 1) {
      lastSingleTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
    }
  }

  function onTouchMove(e: React.TouchEvent) {
    e.stopPropagation();
    if (e.touches.length === 2) {
      const newDist = getDist(e.touches[0], e.touches[1]);
      const newMid = getMid(e.touches[0], e.touches[1]);
      if (lastDistRef.current !== null) {
        const ratio = newDist / lastDistRef.current;
        const newScale = Math.min(5, Math.max(1, scaleRef.current * ratio));
        // Zoom toward midpoint
        if (lastMidpointRef.current) {
          const dx = (newMid.x - lastMidpointRef.current.x);
          const dy = (newMid.y - lastMidpointRef.current.y);
          setTranslate((t) => ({ x: t.x + dx, y: t.y + dy }));
        }
        setScale(newScale);
      }
      lastDistRef.current = newDist;
      lastMidpointRef.current = newMid;
    } else if (e.touches.length === 1 && scaleRef.current > 1) {
      // Pan when zoomed
      if (lastSingleTouchRef.current) {
        const dx = e.touches[0].clientX - lastSingleTouchRef.current.x;
        const dy = e.touches[0].clientY - lastSingleTouchRef.current.y;
        setTranslate((t) => ({ x: t.x + dx, y: t.y + dy }));
        lastSingleTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: lastSingleTouchRef.current.time };
      }
    }
  }

  function onTouchEnd(e: React.TouchEvent) {
    e.stopPropagation();
    setIsGesturing(false);
    if (e.touches.length > 0) return;

    lastDistRef.current = null;

    const touch = lastSingleTouchRef.current;
    if (!touch) return;

    const endX = e.changedTouches[0]?.clientX ?? touch.x;
    const endY = e.changedTouches[0]?.clientY ?? touch.y;
    const dx = endX - touch.x;
    const dy = endY - touch.y;
    const elapsed = Date.now() - touch.time;

    // Swipe navigation (only when not zoomed and multi-image)
    if (scaleRef.current === 1 && urls.length > 1) {
      if (Math.abs(dx) > 60 && elapsed < 400 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        navigate(dx < 0 ? 1 : -1);
        lastSingleTouchRef.current = null;
        return;
      }
    }

    // Double-tap to toggle zoom
    const now = Date.now();
    const lastTap = lastTapRef.current;
    if (lastTap && now - lastTap.time < 300 && Math.abs(endX - lastTap.x) < 30 && Math.abs(endY - lastTap.y) < 30) {
      if (scaleRef.current > 1) {
        resetTransform();
      } else {
        setScale(2.5);
        setTranslate({ x: 0, y: 0 });
      }
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { x: endX, y: endY, time: now };
    }

    lastSingleTouchRef.current = null;
  }

  function onBackdropClick() {
    if (scaleRef.current > 1) {
      resetTransform();
    } else {
      onClose();
    }
  }

  const currentUrl = urls[idx] ?? "";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
      onClick={onBackdropClick}
    >
      {/* Close button */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 end-4 z-10 w-10 h-10 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center text-white transition-colors"
        aria-label={tCommon("close")}
      >
        <X className="w-5 h-5" />
      </button>

      {/* Navigation buttons */}
      {urls.length > 1 && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); navigate(-1); }}
            className="absolute start-3 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full flex items-center justify-center bg-black/30 hover:bg-black/50 text-white transition-colors"
            aria-label={t("previous")}
          >
            <ChevronLeft className="w-6 h-6 rtl:rotate-180" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); navigate(1); }}
            className="absolute end-3 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full flex items-center justify-center bg-black/30 hover:bg-black/50 text-white transition-colors"
            aria-label={t("next")}
          >
            <ChevronRight className="w-6 h-6 rtl:rotate-180" />
          </button>
          <div className="absolute bottom-4 end-4 z-10 bg-black/50 text-white text-xs px-2 py-1 rounded-full pointer-events-none">
            {idx + 1} / {urls.length}
          </div>
        </>
      )}

      {/* Image container with gesture handling */}
      <div
        ref={containerRef}
        className="relative w-full h-full flex items-center justify-center overflow-hidden"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentUrl}
          alt={urls.length > 1 ? t("altOf", { n: idx + 1, total: urls.length }) : t("alt")}
          className="max-w-full max-h-full object-contain rounded-xl shadow-2xl select-none"
          style={{
            transform: `scale(${scale}) translate(${translate.x / scale}px, ${translate.y / scale}px)`,
            transformOrigin: "center center",
            transition: isGesturing ? "none" : "transform 0.2s ease",
            touchAction: "none",
            userSelect: "none",
            WebkitUserSelect: "none",
            cursor: scale > 1 ? "grab" : "default",
          }}
          draggable={false}
        />
      </div>
    </div>
  );
}
