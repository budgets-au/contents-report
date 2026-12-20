"use client";
import { refreshNavCounts } from "@/lib/nav-counts";
import { useState, useRef } from "react";
import { Camera, ImagePlus, CheckCircle, Loader2, ListTodo, AlertCircle, RefreshCw, X } from "lucide-react";
import { CameraModal } from "@/components/worklist/camera-modal";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { Label } from "@/components/ui/label";
import { LocationPicker } from "@/components/assets/location-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslations } from "next-intl";

type QueuedPhoto = {
  localUrl: string;
  file: File;
  loc: string;
  propId: string;
  status: "uploading" | "done" | "error";
  id?: string;
};

type Property = { id: string; name: string };

export function CaptureForm({ properties = [], defaultPropertyId }: { properties?: Property[]; defaultPropertyId?: string }) {
  const t = useTranslations("worklist");
  const tCommon = useTranslations("common");
  const tFields = useTranslations("fields");
  const tActions = useTranslations("actions");
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [location, setLocation] = useState("");
  const [propertyId, setPropertyId] = useState(properties.find(p => p.id === defaultPropertyId)?.id ?? (properties.length === 1 ? properties[0].id : ""));
  const [queue, setQueue] = useState<QueuedPhoto[]>([]);
  const [showCamera, setShowCamera] = useState(false);

  async function resizeFile(file: File): Promise<File> {
    const MAX = 1280;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) { bitmap.close(); return file; }
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      return await new Promise<File>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) { reject(new Error("toBlob failed")); return; }
          resolve(new File([blob], file.name, { type: "image/jpeg" }));
        }, "image/jpeg", 0.82);
      });
    } catch {
      if (file.size > 3.5 * 1024 * 1024) {
        throw new Error(t("capture.fileTooLarge", { name: file.name }));
      }
      return file;
    }
  }

  async function doUpload(photo: QueuedPhoto) {
    setQueue(prev => prev.map(p => p.localUrl === photo.localUrl ? { ...p, status: "uploading" } : p));
    try {
      const resized = await resizeFile(photo.file);
      const formData = new FormData();
      if (photo.loc) formData.append("location", photo.loc);
      if (photo.propId) formData.append("propertyId", photo.propId);
      formData.append("files", resized);

      const res = await fetch("/api/worklist", { method: "POST", body: formData });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? tCommon("uploadFailed"));
      }
      const created: { id: string; url: string }[] = await res.json();
      setQueue(prev => prev.map(p =>
        p.localUrl === photo.localUrl ? { ...p, status: "done", id: created[0]?.id } : p
      ));
      refreshNavCounts();
    } catch {
      setQueue(prev => prev.map(p =>
        p.localUrl === photo.localUrl ? { ...p, status: "error" } : p
      ));
    }
  }

  function uploadInBackground(files: File[], loc: string, propId: string) {
    for (const file of files) {
      const localUrl = URL.createObjectURL(file);
      const photo: QueuedPhoto = { localUrl, file, loc, propId, status: "uploading" };
      setQueue(prev => [...prev, photo]);
      void doUpload(photo);
    }
  }

  function retry(localUrl: string) {
    const photo = queue.find(p => p.localUrl === localUrl);
    if (photo) void doUpload(photo);
  }

  function dismiss(localUrl: string) {
    setQueue(prev => prev.filter(p => p.localUrl !== localUrl));
  }

  function handleCameraClick() {
    if (typeof navigator !== "undefined" && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
      setShowCamera(true);
    } else {
      cameraRef.current?.click();
    }
  }

  function handleCamera(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    uploadInBackground(files, location, propertyId);
  }

  function handleGallery(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    uploadInBackground(files, location, propertyId);
  }

  const doneCount = queue.filter(p => p.status === "done").length;
  const uploadingCount = queue.filter(p => p.status === "uploading").length;

  return (
    <div className="space-y-6">
      {/* Where card — groups property + location as a single context decision */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
        <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">{t("capture.whereHeading")}</p>

        {properties.length > 0 && (
          <div className="space-y-1.5">
            <Label className="text-sm font-medium text-gray-500 dark:text-gray-400">{tFields("location")}</Label>
            <Select value={propertyId} onValueChange={setPropertyId}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder={t("capture.selectProperty")} />
              </SelectTrigger>
              <SelectContent>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-sm font-medium text-gray-500 dark:text-gray-400">{tFields("room")}</Label>
          <LocationPicker value={location} onChange={setLocation} propertyId={propertyId || undefined} />
        </div>
      </div>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleCamera} />
      <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={handleGallery} />

      <ActionBar label={tActions("toolbar")}>
        {doneCount > 0 && (
          <ActionBarButton
            icon={ListTodo}
            label={tActions("viewWorklist")}
            title={t("capture.goToWorklist", { count: doneCount, photoWord: t("capture.photoWord", { count: doneCount }) })}
            badge={doneCount}
            onClick={() => { window.location.href = "/worklist"; }}
          />
        )}
        <ActionBarButton icon={ImagePlus} label={tActions("photos")} title={t("capture.gallery")} onClick={() => galleryRef.current?.click()} />
        <ActionBarButton tone="primary" icon={Camera} label={tActions("camera")} title={t("capture.camera")} onClick={handleCameraClick} />
      </ActionBar>

      {/* Photo queue */}
      {queue.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            {uploadingCount > 0
              ? <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
              : queue.some(p => p.status === "error")
              ? <AlertCircle className="w-4 h-4 text-red-500" />
              : <CheckCircle className="w-4 h-4 text-green-600" />}
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("capture.progress", { done: doneCount, total: queue.length, photoWord: t("capture.photoWord", { count: queue.length }), location: location ? ` · ${location}` : "" })}
              {uploadingCount > 0 && <span className="text-gray-400 dark:text-gray-500"> · {tCommon("uploading")}</span>}
            </p>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            {queue.map((p) => (
              <div key={p.localUrl} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.localUrl} alt="" className="w-full h-full object-cover" />
                {p.status === "uploading" && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                )}
                {p.status === "error" && (
                  <div className="absolute inset-0 bg-red-900/70 flex flex-col items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => retry(p.localUrl)}
                      title={t("capture.retryUpload")}
                      className="bg-white/20 hover:bg-white/40 rounded-full p-1.5 transition-colors"
                    >
                      <RefreshCw className="w-4 h-4 text-white" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dismiss(p.localUrl)}
                      title={tCommon("dismiss")}
                      className="bg-white/20 hover:bg-white/40 rounded-full p-1 transition-colors"
                    >
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showCamera && (
        <CameraModal
          onCapture={(file) => uploadInBackground([file], location, propertyId)}
          onClose={() => setShowCamera(false)}
          capturedCount={queue.length}
        />
      )}
    </div>
  );
}
