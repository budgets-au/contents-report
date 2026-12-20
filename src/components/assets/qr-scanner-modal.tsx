"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2, CameraOff, AlertCircle } from "lucide-react";
import jsQR from "jsqr";
import { useTranslations } from "next-intl";

export function QrScannerModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations("assets.scanner");
  const tCamera = useTranslations("camera");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "denied" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let stopped = false;

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < video.HAVE_ENOUGH_DATA) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) { rafRef.current = requestAnimationFrame(tick); return; }
      ctx.drawImage(video, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(imageData.data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
      if (result) {
        const pattern = new RegExp(`^${window.location.origin}/assets/([^/?#]+)$`);
        const match = result.data.match(pattern);
        if (match) {
          streamRef.current?.getTracks().forEach((t) => t.stop());
          cancelAnimationFrame(rafRef.current);
          onClose();
          router.push(`/assets/${match[1]}`);
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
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
        if (!stopped) {
          setStatus("scanning");
          tick();
        }
      } catch (err: unknown) {
        if (stopped) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setStatus("denied");
        } else {
          setStatus("error");
          setErrorMsg(err instanceof Error ? err.message : "");
        }
      }
    }

    start();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [onClose, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center">
      <button
        onClick={onClose}
        className="absolute top-4 end-4 z-10 w-10 h-10 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center text-white transition-colors"
        aria-label={t("close")}
      >
        <X className="w-5 h-5" />
      </button>

      {status === "starting" && (
        <div className="flex flex-col items-center gap-3 text-white">
          <Loader2 className="w-8 h-8 animate-spin" />
          <p className="text-sm text-white/70">{t("starting")}</p>
        </div>
      )}

      {status === "denied" && (
        <div className="flex flex-col items-center gap-4 px-8 text-center">
          <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center">
            <CameraOff className="w-8 h-8 text-white/60" />
          </div>
          <p className="text-white font-medium">{tCamera("deniedTitle")}</p>
          <p className="text-sm text-white/60">{tCamera("deniedBody")}</p>
          <button onClick={onClose} className="mt-2 px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white text-sm transition-colors">
            {tCommon("close")}
          </button>
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-col items-center gap-4 px-8 text-center">
          <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-white/60" />
          </div>
          <p className="text-white font-medium">{tCamera("unavailable")}</p>
          {errorMsg && <p className="text-sm text-white/60">{errorMsg}</p>}
          <button onClick={onClose} className="mt-2 px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white text-sm transition-colors">
            {tCommon("close")}
          </button>
        </div>
      )}

      <div className={status !== "scanning" ? "hidden" : "relative w-full max-w-sm mx-4"}>
        <div className="relative aspect-square rounded-xl overflow-hidden bg-black">
          <video ref={videoRef} className="w-full h-full object-cover" playsInline muted autoPlay />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-48 h-48 relative">
              <span className="absolute top-0 start-0 w-8 h-8 border-t-2 border-s-2 border-white/70 rounded-ss-sm" />
              <span className="absolute top-0 end-0 w-8 h-8 border-t-2 border-e-2 border-white/70 rounded-se-sm" />
              <span className="absolute bottom-0 start-0 w-8 h-8 border-b-2 border-s-2 border-white/70 rounded-es-sm" />
              <span className="absolute bottom-0 end-0 w-8 h-8 border-b-2 border-e-2 border-white/70 rounded-ee-sm" />
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-sm text-white/60">{t("hint")}</p>
      </div>

      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
    </div>
  );
}
