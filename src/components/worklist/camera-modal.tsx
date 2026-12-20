"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, Loader2, CameraOff, AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";

interface CameraModalProps {
  onCapture: (file: File) => void;
  onClose: () => void;
  capturedCount: number;
}

function pinchDistance(t0: React.Touch, t1: React.Touch) {
  const dx = t0.clientX - t1.clientX;
  const dy = t0.clientY - t1.clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

export function CameraModal({ onCapture, onClose, capturedCount }: CameraModalProps) {
  const t = useTranslations("worklist.camera");
  const tCamera = useTranslations("camera");
  const tCommon = useTranslations("common");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"starting" | "ready" | "denied" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [flash, setFlash] = useState(false);
  const [zoom, setZoom] = useState(1);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const zoomHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showZoom, setShowZoom] = useState(false);

  useEffect(() => {
    let stopped = false;
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
          audio: false,
        });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.setAttribute("playsinline", "true");
          video.muted = true;
          await video.play();
        }
        if (!stopped) setStatus("ready");
      } catch (err: unknown) {
        if (stopped) return;
        const name = err instanceof Error ? err.name : "";
        setStatus(name === "NotAllowedError" || name === "PermissionDeniedError" ? "denied" : "error");
        if (err instanceof Error) setErrorMsg(err.message);
      }
    }
    start();
    return () => { stopped = true; streamRef.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      pinchRef.current = { dist: pinchDistance(e.touches[0], e.touches[1]), zoom };
    }
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (e.touches.length !== 2 || !pinchRef.current) return;
    e.preventDefault();
    const scale = pinchDistance(e.touches[0], e.touches[1]) / pinchRef.current.dist;
    const newZoom = Math.min(5, Math.max(1, pinchRef.current.zoom * scale));
    setZoom(newZoom);
    setShowZoom(true);
    if (zoomHideTimer.current) clearTimeout(zoomHideTimer.current);
    zoomHideTimer.current = setTimeout(() => setShowZoom(false), 1500);
  }

  function handleTouchEnd() {
    pinchRef.current = null;
  }

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video || status !== "ready") return;
    const canvas = document.createElement("canvas");
    const srcW = video.videoWidth / zoom;
    const srcH = video.videoHeight / zoom;
    const srcX = (video.videoWidth - srcW) / 2;
    const srcY = (video.videoHeight - srcH) / 2;
    canvas.width = Math.round(srcW);
    canvas.height = Math.round(srcH);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], `photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
      setFlash(true);
      setTimeout(() => setFlash(false), 120);
    }, "image/jpeg", 0.92);
  }, [status, onCapture, zoom]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="absolute top-0 start-0 end-0 z-10 flex items-center justify-between px-4 pt-4">
        {capturedCount > 0
          ? <span className="text-white text-sm font-medium bg-black/60 rounded-full px-3 py-1">{t("photoCount", { count: capturedCount })}</span>
          : <span />}
        <button
          onClick={onClose}
          className="w-11 h-11 bg-black/70 hover:bg-black/90 border border-white/30 rounded-full flex items-center justify-center text-white transition-colors shadow-lg"
          aria-label={t("close")}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Camera feed */}
      <div
        className="flex-1 relative overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
          playsInline muted autoPlay
        />
        {flash && <div className="absolute inset-0 bg-white/60 pointer-events-none" />}

        {/* Zoom indicator */}
        {showZoom && zoom > 1.05 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 text-white text-sm font-medium px-3 py-1 rounded-full pointer-events-none">
            {zoom.toFixed(1)}×
          </div>
        )}

        {status === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <Loader2 className="w-8 h-8 animate-spin text-white" />
          </div>
        )}
        {status === "denied" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <div className="flex flex-col items-center gap-4 px-8 text-center">
              <CameraOff className="w-12 h-12 text-white/40" />
              <p className="text-white font-medium">{tCamera("deniedTitle")}</p>
              <p className="text-sm text-white/60">{tCamera("deniedBody")}</p>
              <button onClick={onClose} className="mt-2 px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white text-sm transition-colors">{tCommon("close")}</button>
            </div>
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <div className="flex flex-col items-center gap-4 px-8 text-center">
              <AlertCircle className="w-12 h-12 text-white/40" />
              <p className="text-white font-medium">{tCamera("unavailable")}</p>
              {errorMsg && <p role="alert" className="text-sm text-white/60">{errorMsg}</p>}
              <button onClick={onClose} className="mt-2 px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white text-sm transition-colors">{tCommon("close")}</button>
            </div>
          </div>
        )}
      </div>

      {/* Capture button */}
      {status === "ready" && (
        <div className="flex items-center justify-center pb-10 pt-6 bg-black">
          <button
            onClick={capture}
            className="w-20 h-20 rounded-full bg-white border-4 border-gray-300 hover:scale-95 active:scale-90 transition-transform shadow-xl"
            aria-label={tCamera("takePhoto")}
          />
        </div>
      )}
    </div>
  );
}
