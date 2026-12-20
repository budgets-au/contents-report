"use client";
import Image from "next/image";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { WorklistPhotoPicker, type PickedWorklistPhoto } from "@/components/assets/worklist-photo-picker";
import { X, ImagePlus, Camera, Loader2, Sparkles, Check, Lock, AlertCircle, ExternalLink, Globe, QrCode, ChevronDown } from "lucide-react";
import QRCodeSVG from "react-qr-code";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ASSET_CONDITIONS } from "@/lib/utils";
import { LocationPicker } from "@/components/assets/location-picker";
import { CategoryPicker } from "@/components/assets/category-picker";
import { TagEditor } from "@/components/assets/tag-editor";
import { parseTags } from "@/lib/tags";
import type { Asset, AssetImage } from "@prisma/client";

type AssetWithImages = Asset & { images: AssetImage[] };

export type WorklistPreviewImage = { worklistId: string; url: string; filename: string };

interface AssetFormProps {
  asset?: AssetWithImages;
  mode: "create" | "edit";
  worklistImages?: WorklistPreviewImage[];
  prefilledLocation?: string;
  prefilledPropertyId?: string;
  properties?: { id: string; name: string }[];
  returnTo?: string;
  nextWorklistHref?: string;
  isAdmin?: boolean;
  rrpEnabled?: boolean;
}

type PreviewImage = {
  id?: string;          // existing AssetImage id
  worklistId?: string;  // WorklistPhoto id (pre-loaded from worklist)
  url: string;
  isPrimary: boolean;
  isNew?: boolean;
  file?: File;
  staging?: boolean;    // staging upload in progress
  staged?: { url: string; size: number }; // staging upload complete
  stagingError?: boolean; // staging upload failed
};

export function AssetForm({ asset, mode, worklistImages = [], prefilledLocation = "", prefilledPropertyId = "", properties = [], returnTo, nextWorklistHref, isAdmin = false, rrpEnabled = true }: AssetFormProps) {
  const router = useRouter();
  const t = useTranslations('assets');
  const tFields = useTranslations("fields");
  const tCamera = useTranslations("camera");
  const tNav = useTranslations("nav");
  const tCommon = useTranslations('common');
  const tActions = useTranslations('actions');
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [tags, setTags] = useState<string[]>(parseTags(asset?.tags));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [, setUploadingImages] = useState(false);
  const [identifyStatus, setIdentifyStatus] = useState("");
  const [identifyError, setIdentifyError] = useState("");
  const [identifyTokens, setIdentifyTokens] = useState<{ input: number; output: number; total: number } | null>(null);
  const [rrpTokens, setRrpTokens] = useState<{ input: number; output: number; total: number } | null>(null);
  const [aiFilledFields, setAiFilledFields] = useState<Set<string>>(new Set());
  const [priceLocked, setPriceLocked] = useState(asset?.priceLocked ?? false);
  const [rrpSources, setRrpSources] = useState<{ url: string; title: string }[]>(
    Array.isArray(asset?.rrpSources) ? (asset.rrpSources as { url: string; title: string }[]) : []
  );
  const [rrpNote, setRrpNote] = useState<string | null>(
    typeof asset?.rrpNote === "string" ? asset.rrpNote : null
  );
  const [rrpSearching, setRrpSearching] = useState(false);
  const [rrpIsEstimate, setRrpIsEstimate] = useState<boolean | null>(
    typeof asset?.rrpIsEstimate === "boolean" ? asset.rrpIsEstimate : null
  );
  const [rrpError, setRrpError] = useState<string | null>(null);
  const [showIdentifyButton, setShowIdentifyButton] = useState(true);
  const [showAiPriceSearch, setShowAiPriceSearch] = useState(false);
  const priceSearchActive = rrpEnabled && showAiPriceSearch;
  const [showMoreDetails, setShowMoreDetails] = useState(() =>
    mode === "edit" && !!(
      asset?.condition !== "GOOD" ||
      (asset?.quantity ?? 1) > 1 ||
      asset?.serialNumber ||
      asset?.purchaseDate ||
      asset?.warrantyExpiry ||
      asset?.description ||
      parseTags(asset?.tags).length > 0
    )
  );
  const [qrPrefEnabled, setQrPrefEnabled] = useState(false);
  const [qrEnabled, setQrEnabled] = useState(asset?.qrCode ?? false);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [qrValue, setQrValue] = useState("");
  const autoIdentifyFired = useRef(false);

  useEffect(() => {
    if (asset?.id) setQrValue(`${window.location.origin}/assets/${asset.id}`);
  }, [asset?.id]);

  const initialPreviews: PreviewImage[] = asset?.images?.map(img => ({
    id: img.id, url: img.url, isPrimary: img.isPrimary,
  })) ?? worklistImages.map((wl, i) => ({
    worklistId: wl.worklistId, url: wl.url, isPrimary: i === 0,
  }));
  const [previewImages, setPreviewImages] = useState<PreviewImage[]>(initialPreviews);

  useEffect(() => {
    setShowIdentifyButton(localStorage.getItem("pref_show_identify_button") !== "0");
    setShowAiPriceSearch(localStorage.getItem("pref_show_ai_price_search") === "1");
    setQrPrefEnabled(localStorage.getItem("pref_enable_qr_codes") === "1");
  }, []);

  // Auto-identify when creating from worklist, if user preference is on
  useEffect(() => {
    if (mode === "create" && worklistImages.length > 0 && !autoIdentifyFired.current) {
      if (typeof window !== "undefined" && localStorage.getItem("pref_auto_identify") === "1") {
        autoIdentifyFired.current = true;
        // Small delay to let the component fully render before starting
        setTimeout(() => identifyWithAI(), 300);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [form, setForm] = useState({
    name: asset?.name ?? "",
    description: asset?.description ?? "",
    category: asset?.category ?? "Other",
    condition: asset?.condition ?? "GOOD",
    brand: asset?.brand ?? "",
    model: asset?.model ?? "",
    serialNumber: asset?.serialNumber ?? "",
    purchasePrice: asset?.purchasePrice?.toString() ?? "",
    purchaseDate: asset?.purchaseDate ? new Date(asset.purchaseDate).toISOString().split("T")[0] : "",
    warrantyExpiry: asset?.warrantyExpiry ? new Date(asset.warrantyExpiry).toISOString().split("T")[0] : "",
    location: asset?.location ?? prefilledLocation,
    notes: asset?.notes ?? "",
    propertyId: asset?.propertyId ?? prefilledPropertyId,
    quantity: asset?.quantity?.toString() ?? "1",
  });

  function handleChange(field: string, value: string | boolean) {
    if (field === "purchasePrice") {
      setPriceLocked((value as string).trim() !== "");
      setRrpIsEstimate(null);
      setRrpError(null);
    }
    setForm((prev) => ({ ...prev, [field]: value }));
    setAiFilledFields((prev) => { const next = new Set(prev); next.delete(field); return next; });
    if (fieldErrors[field]) setFieldErrors((prev) => { const next = { ...prev }; delete next[field]; return next; });
  }

  function ai(field: string) {
    return aiFilledFields.has(field) ? "ring-2 ring-violet-400 bg-violet-50" : "";
  }

  function addFiles(files: File[]) {
    const newPreviews: PreviewImage[] = files.map((file, i) => ({
      url: URL.createObjectURL(file),
      isPrimary: previewImages.length === 0 && i === 0,
      isNew: true,
      file,
      staging: true,
    }));
    setPreviewImages((prev) => [...prev, ...newPreviews]);

    // Kick off eager staging uploads in the background — don't await
    for (const preview of newPreviews) {
      void (async () => {
        try {
          const resized = await resizeFileForUpload(preview.file!);
          const fd = new FormData();
          fd.append("files", resized, preview.file!.name);
          const res = await fetch("/api/upload/stage", { method: "POST", body: fd });
          if (!res.ok) throw new Error(t('form.errorStageFailed'));
          const { staged } = await res.json() as { staged: { url: string; size: number }[] };
          setPreviewImages(prev => prev.map(p =>
            p.url === preview.url ? { ...p, staging: false, staged: staged[0] } : p
          ));
        } catch {
          setPreviewImages(prev => prev.map(p =>
            p.url === preview.url ? { ...p, staging: false, stagingError: true } : p
          ));
        }
      })();
    }
  }

  function handleGallerySelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    // Reset first so the same file can always be re-selected
    e.target.value = "";
    addFiles(files);
  }

  function handleCameraCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    addFiles(files);
  }

  function removeImage(index: number) {
    setPreviewImages((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      // If we removed the primary, make the first one primary
      if (prev[index]?.isPrimary && updated.length > 0) {
        updated[0] = { ...updated[0], isPrimary: true };
      }
      return updated;
    });
  }

  function setPrimary(index: number) {
    setPreviewImages((prev) =>
      prev.map((img, i) => ({ ...img, isPrimary: i === index }))
    );
  }

  // Photos picked from the worklist: attached on save (see attachWorklistImages).
  function addWorklistPhotos(photos: PickedWorklistPhoto[]) {
    setPreviewImages((prev) => {
      const have = new Set(prev.map((img) => img.worklistId).filter(Boolean));
      const added = photos
        .filter((p) => !have.has(p.id))
        .map((p, i) => ({ worklistId: p.id, url: p.url, isPrimary: prev.length === 0 && i === 0 }));
      return [...prev, ...added];
    });
  }

  async function resizeFileForUpload(file: File): Promise<File> {
    const MAX = 1280; // 5 photos at ~400KB each = ~2MB, well under Vercel's 4.5MB limit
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
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      // Decode data URL directly — avoids fetch(dataUrl) which is blocked on iOS Safari
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: "image/jpeg" });
      return new File([blob], file.name, { type: "image/jpeg" });
    } catch {
      if (file.size > 3.5 * 1024 * 1024) {
        throw new Error(
          t('form.errorCompressFailed', { name: file.name, size: (file.size / 1024 / 1024).toFixed(1) })
        );
      }
      return file;
    }
  }

  async function uploadImages(
    assetId: string,
    imagesToUpload: { isPrimary: boolean }[],
    resizedFiles: File[]
  ) {
    if (imagesToUpload.length === 0 || resizedFiles.length === 0) return;

    // Upload all photos in parallel
    const results = await Promise.all(
      resizedFiles.map((file, i) => {
        const fd = new FormData();
        fd.append("assetId", assetId);
        fd.append("isPrimary", (imagesToUpload[i]?.isPrimary ?? false) ? "true" : "false");
        fd.append("files", file);
        return fetch("/api/upload", { method: "POST", body: fd });
      })
    );

    const errors: string[] = [];
    for (let i = 0; i < results.length; i++) {
      if (!results[i].ok) {
        const data = await results[i].json().catch(() => ({}));
        errors.push(data.error ?? t('form.errorPhotoFailed', { n: i + 1 }));
      }
    }
    if (errors.length === resizedFiles.length) throw new Error(errors[0]);
    if (errors.length > 0) throw new Error(t('form.errorPhotosFailed', { count: errors.length, total: resizedFiles.length, first: errors[0] }));
  }

  async function syncPrimaryImage(assetId: string) {
    // If an existing image was set as primary, persist it to the DB
    const primaryExisting = previewImages.find((img) => img.id && img.isPrimary);
    if (!primaryExisting?.id) return;
    // Only need to call if it differs from the original
    const originalPrimary = asset?.images.find((img) => img.isPrimary);
    if (originalPrimary?.id === primaryExisting.id) return;
    const res = await fetch(`/api/assets/${assetId}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId: primaryExisting.id }),
    });
    if (!res.ok) console.error("syncPrimaryImage failed", assetId, res.status);
  }

  async function attachWorklistImages(assetId: string) {
    const worklistIds = previewImages.filter((img) => img.worklistId).map((img) => img.worklistId!);
    if (worklistIds.length === 0) return;
    await fetch("/api/worklist/attach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Tell the server which photo is the cover: one of these, or none (null).
      body: JSON.stringify({ assetId, photoIds: worklistIds, primaryPhotoId: previewImages.find((img) => img.isPrimary)?.worklistId ?? null }),
    });
  }

  async function deleteRemovedImages() {
    if (!asset) return;
    const remainingIds = new Set(previewImages.filter(img => img.id).map(img => img.id));
    const toDelete = asset.images.filter(img => !remainingIds.has(img.id));
    for (const img of toDelete) {
      const res = await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId: img.id }),
      });
      if (!res.ok) console.error("deleteRemovedImages failed", img.id, res.status);
    }
  }

  async function deleteRemovedWorklistImages() {
    // If user removed a worklist image before saving, delete it from worklist
    const keptWorklistIds = new Set(previewImages.filter(img => img.worklistId).map(img => img.worklistId));
    for (const wl of worklistImages) {
      if (!keptWorklistIds.has(wl.worklistId)) {
        await fetch(`/api/worklist/${wl.worklistId}`, { method: "DELETE" }).catch(() => {});
      }
    }
  }


  async function toBase64(img: typeof previewImages[0]): Promise<{ base64: string; mediaType: string }> {
    const MAX = 1024;
    const blob = img.file
      ? img.file
      : await (async () => {
          const ctrl = new AbortController();
          const timeout = setTimeout(() => ctrl.abort(), 10000);
          try {
            const res = await fetch(img.url, { signal: ctrl.signal });
            return await res.blob();
          } finally {
            clearTimeout(timeout);
          }
        })();

    try {
      const bitmap = await createImageBitmap(blob);
      const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no context");
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      const b64 = dataUrl.split(",")[1];
      if (!b64) throw new Error("empty output");
      return { base64: b64, mediaType: "image/jpeg" };
    } catch {
      // Fall back to raw FileReader — no resize but guaranteed to work
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ base64: (reader.result as string).split(",")[1], mediaType: blob.type || "image/jpeg" });
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  }

  async function identifyWithAI() {
    if (previewImages.length === 0) return;

    setIdentifyStatus(t('form.statusStarting'));
    setIdentifyError("");

    try {
      // Send all images (primary first), up to 5
      const ordered = [
        ...previewImages.filter((img) => img.isPrimary),
        ...previewImages.filter((img) => !img.isPrimary),
      ].slice(0, 5);

      // Build image payloads — use server URL directly for already-uploaded images
      // to avoid cross-origin fetch issues. Only base64-encode local files.
      type ImagePayload = { base64: string; mediaType: string } | { url: string };
      const images: ImagePayload[] = [];
      for (let i = 0; i < ordered.length; i++) {
        const img = ordered[i];
        setIdentifyStatus(ordered.length === 1 ? t('form.statusCheckingPhoto') : t('form.statusCheckingPhotoN', { current: i + 1, total: ordered.length }));
        if (img.staged?.url) {
          images.push({ url: img.staged.url });
        } else if (img.url && !img.url.startsWith("blob:")) {
          // Worklist or existing asset photo — already on server
          images.push({ url: img.url });
        } else {
          images.push(await toBase64(img));
        }
      }

      setIdentifyStatus(t('form.statusAnalysing'));
      const res = await fetch("/api/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? t('form.errorIdentificationFailed'));
      }

      const { identified, tokensUsed } = data;
      if (tokensUsed && typeof tokensUsed.input === "number" && typeof tokensUsed.output === "number") {
        const total = tokensUsed.input + tokensUsed.output + (tokensUsed.cacheCreation ?? 0) + (tokensUsed.cacheRead ?? 0);
        setIdentifyTokens({ input: tokensUsed.input, output: tokensUsed.output, total });
      }

      // Validate and truncate all AI-returned fields before use
      const safeStr = (val: unknown, max: number): string =>
        typeof val === "string" ? val.slice(0, max) : "";
      const safePositiveNum = (val: unknown): number => {
        const n = Number(val);
        return Number.isFinite(n) && n > 0 ? n : 0;
      };

      const safeIdentified = {
        name: safeStr(identified.name, 200),
        brand: safeStr(identified.brand, 100),
        model: safeStr(identified.model, 100),
        category: safeStr(identified.category, 100),
        condition: safeStr(identified.condition, 20),
        description: safeStr(identified.description, 5000),
        serialNumber: safeStr(identified.serialNumber, 100),
        confidence: typeof identified.confidence === "number" ? identified.confidence : 0,
        rrp: safePositiveNum(identified.rrp),
        estimatedValue: safePositiveNum(identified.estimatedValue),
        purchasePrice: safePositiveNum(identified.purchasePrice),
      };

      const highConfidence = safeIdentified.confidence >= 0.55;
      const finalRrp = safeIdentified.rrp;

      // Only mark as AI estimate if there's no existing web-sourced price data
      if (rrpIsEstimate !== false) {
        setRrpIsEstimate(true);
      }

      // Compute updates from current form snapshot so filled set is ready immediately
      const updates: Record<string, string> = {};
      const filled = new Set<string>();
      if (safeIdentified.name) { updates.name = safeIdentified.name; filled.add("name"); }
      if (safeIdentified.brand) { updates.brand = safeIdentified.brand; filled.add("brand"); }
      if (safeIdentified.model) { updates.model = safeIdentified.model; filled.add("model"); }
      if (safeIdentified.category) { updates.category = safeIdentified.category; filled.add("category"); }
      if (safeIdentified.condition) { updates.condition = safeIdentified.condition; filled.add("condition"); }
      if (safeIdentified.description && !form.description) { updates.description = safeIdentified.description; filled.add("description"); }
      if (safeIdentified.serialNumber && !form.serialNumber) { updates.serialNumber = safeIdentified.serialNumber; filled.add("serialNumber"); }
      if (highConfidence && finalRrp > 0 && !priceLocked) {
        updates.purchasePrice = String(finalRrp);
        filled.add("purchasePrice");
      }
      setForm((prev) => ({ ...prev, ...updates }));
      setAiFilledFields(filled);
      if (filled.has("serialNumber") || filled.has("description")) setShowMoreDetails(true);
    } catch (err: unknown) {
      setIdentifyError(err instanceof Error ? err.message : t('form.couldNotIdentify'));
    } finally {
      setIdentifyStatus("");
    }
  }


  async function generateQr() {
    if (!asset?.id || generatingQr) return;
    setGeneratingQr(true);
    const res = await fetch(`/api/assets/${asset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrCode: true }),
    });
    if (res.ok) setQrEnabled(true);
    setGeneratingQr(false);
  }

  async function removeQrFromForm() {
    if (!asset?.id || generatingQr) return;
    setGeneratingQr(true);
    const res = await fetch(`/api/assets/${asset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrCode: false }),
    });
    if (res.ok) setQrEnabled(false);
    setGeneratingQr(false);
  }

  async function searchForPrice() {
    if (rrpSearching) return;
    setRrpSearching(true);
    setRrpSources([]);
    setRrpNote(null);
    setRrpError(null);
    try {
      const res = await fetch("/api/rrp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          brand: form.brand,
          model: form.model,
          category: form.category,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.note) setRrpNote(data.note);
        if (Array.isArray(data.sources)) setRrpSources(data.sources);
        if (data.tokensUsed) {
          const total = data.tokensUsed.input + data.tokensUsed.output + (data.tokensUsed.cacheCreation ?? 0) + (data.tokensUsed.cacheRead ?? 0);
          setRrpTokens({ input: data.tokensUsed.input, output: data.tokensUsed.output, total });
        }
        setRrpIsEstimate(false);
        if (data.rrp && !priceLocked) {
          setForm((prev) => ({ ...prev, purchasePrice: String(data.rrp) }));
          setAiFilledFields((prev) => { const s = new Set(prev); s.add("purchasePrice"); return s; });
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setRrpError((err as Record<string, string>).error ?? t('form.rrpNotFound'));
        // Leave rrpIsEstimate unchanged — don't clear existing provenance on failure
      }
    } catch {
      setRrpError(t('form.rrpConnectionFailed'));
      // Leave rrpIsEstimate unchanged — don't clear existing provenance on failure
    } finally {
      setRrpSearching(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) { setError(t('form.errorNameRequired')); return; }

    // Client-side price validation before hitting the API
    if (form.purchasePrice) {
      const n = parseFloat(form.purchasePrice);
      if (!isNaN(n) && n > 99_999_999.99) {
        setFieldErrors({ purchasePrice: t('form.priceTooLarge') });
        return;
      }
    }

    setSaving(true);
    setError("");
    setFieldErrors({});
    let firstAsset = false;

    try {
      const payload = {
        ...form,
        // In edit mode tags are managed by TagEditor (immediate saves), so omit here
        ...(mode === "create" ? { tags } : {}),
        priceLocked,
        purchasePrice: form.purchasePrice || null,
        purchaseDate: form.purchaseDate || null,
        warrantyExpiry: form.warrantyExpiry || null,
        quantity: Math.max(1, parseInt(form.quantity) || 1),
        rrpNote: rrpNote || null,
        rrpSources: rrpSources.length > 0 ? rrpSources : null,
        rrpIsEstimate: rrpIsEstimate,
      };

      // Photos already staged (uploaded in background while user filled the form)
      const stagedImages = previewImages
        .filter(img => img.isNew && img.staged)
        .map(img => ({ url: img.staged!.url, size: img.staged!.size, isPrimary: img.isPrimary }));

      // Photos not yet staged (staging failed or still in progress) — upload after save
      const unstagedImages = previewImages.filter(img => img.isNew && !img.staged && img.file);

      // Pre-resize unstaged photos in parallel with the asset save API call
      const resizePromise = unstagedImages.length > 0
        ? Promise.all(unstagedImages.map(img => resizeFileForUpload(img.file!)))
        : Promise.resolve([] as File[]);

      let assetId = asset?.id;

      if (mode === "create") {
        const res = await fetch("/api/assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, stagedImages }),
        });
        if (!res.ok) {
          const d = await res.json();
          if (d.field) setFieldErrors({ [d.field]: d.error });
          throw new Error(d.error);
        }
        const created = await res.json();
        assetId = created.id;
        if (created.firstAsset === true) firstAsset = true;
      } else {
        const res = await fetch(`/api/assets/${asset!.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const d = await res.json();
          if (d.field) setFieldErrors({ [d.field]: d.error });
          throw new Error(d.error);
        }
      }

      if (!assetId) throw new Error(t('form.errorAssetIdMissing'));

      const resizedFiles = await resizePromise;

      setUploadingImages(true);
      const postSaveResults = await Promise.allSettled([
        deleteRemovedImages(),
        deleteRemovedWorklistImages(),
        uploadImages(assetId, unstagedImages, resizedFiles),
        attachWorklistImages(assetId),
        syncPrimaryImage(assetId),
      ]);
      const postSaveErrors = postSaveResults.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
      if (postSaveErrors.length > 0) {
        const reason = postSaveErrors[0].reason;
        const msg = reason instanceof Error ? reason.message : String(reason);
        setError(t('form.errorSavedButPhotosFailed', { message: msg }));
        setSaving(false);
        setUploadingImages(false);
        return;
      }

      const autoAdvance = typeof window !== "undefined" && localStorage.getItem("pref_worklist_auto_advance") === "1";
      const isWorklist = worklistImages.length > 0;
      const dest = isWorklist && autoAdvance
        ? (nextWorklistHref ?? "/worklist")
        : isWorklist
          ? "/worklist"
          : firstAsset
            ? "/assets?firstAsset=1"
            : (returnTo ?? `/assets/${assetId}`);
      // Hard-navigate when going to next worklist item (same route segment — router cache would serve stale server component)
      if (isWorklist && autoAdvance && nextWorklistHref) {
        window.location.href = dest;
      } else {
        router.replace(dest);
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : tCommon('somethingWentWrong'));
      setSaving(false);
      setUploadingImages(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}

      {/* ── Photo section ─────────────────────────────────── */}
      <div>
        <Label className="mb-3 block text-base font-semibold">{t('form.photos')}</Label>

        {/* Thumbnail grid */}
        {(previewImages.length > 0 || (mode === "edit" && qrEnabled)) && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
            {/* QR thumbnail */}
            {mode === "edit" && asset && qrPrefEnabled && qrEnabled && qrValue && (
              <div className="relative aspect-square rounded-xl overflow-hidden border-2 border-gray-200 bg-white dark:bg-gray-800 flex items-center justify-center">
                <QRCodeSVG value={qrValue} size={56} />
                <div className="absolute top-1 end-1">
                  <button
                    type="button"
                    onClick={removeQrFromForm}
                    disabled={generatingQr}
                    aria-label={t("gallery.removeQr")}
                    className="w-6 h-6 bg-black/60 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors disabled:opacity-50"
                  >
                    {generatingQr ? <Loader2 className="w-3.5 h-3.5 text-white animate-spin" /> : <X className="w-3.5 h-3.5 text-white" />}
                  </button>
                </div>
              </div>
            )}
            {previewImages.map((img, i) => (
              <div key={i} className="relative aspect-square rounded-xl overflow-hidden border-2 border-gray-200 bg-gray-100">
                <Image fill src={img.url} alt={img.isPrimary ? t("coverPhotoAlt", { name: form.name || t("untitledItem") }) : t("photoAltN", { name: form.name || t("untitledItem"), n: i + 1 })} className="object-cover" sizes="80px" />
                {img.isPrimary && !img.staging && (
                  <div className="absolute bottom-0 start-0 end-0 bg-blue-600 text-white text-[10px] text-center py-0.5 font-medium">
                    {t('form.cover')}
                  </div>
                )}
                {/* Staging upload progress overlay */}
                {img.staging && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                )}
                {img.stagingError && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-400" />
                  </div>
                )}
                {/* Always-visible controls — accessible on touch */}
                <div className="absolute top-1 end-1 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    aria-label={t('form.removePhoto')}
                    className="w-6 h-6 bg-black/60 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors"
                  >
                    <X className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
                {!img.isPrimary && !img.staging && (
                  <button
                    type="button"
                    onClick={() => setPrimary(i)}
                    className="absolute bottom-0 start-0 end-0 bg-black/50 hover:bg-blue-600 text-white text-[10px] text-center py-1 font-medium transition-colors"
                  >
                    {t('form.setCover')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {previewImages.length === 0 && !(mode === "edit" && qrPrefEnabled && qrEnabled) && (
          <div className="flex items-center gap-3 rounded-xl border-2 border-dashed border-gray-200 px-4 py-5 text-sm text-gray-400 dark:border-gray-700 dark:text-gray-500">
            <ImagePlus className="h-5 w-5 shrink-0 text-gray-300 dark:text-gray-600" aria-hidden />
            {tActions('noPhotos')}
          </div>
        )}

        {/* AI identify progress (the Identify action is in the action bar) */}
        {identifyStatus && (
          <p role="status" className="flex items-center gap-2 text-sm text-violet-700 dark:text-violet-300">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {identifyStatus}
          </p>
        )}
        {identifyError && (
          <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
            {identifyError}
          </p>
        )}

        {/* Hidden inputs */}
        {/* capture="environment" uses rear camera on mobile */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleCameraCapture}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleGallerySelect}
        />
      </div>

      {/* ── Basic info ────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">{tFields('itemName')} <span className="text-red-500 ms-0.5" aria-hidden="true">*</span></Label>
          <Input
            id="name"
            value={form.name}
            onChange={(e) => handleChange("name", e.target.value)}
            placeholder={t('form.itemNamePlaceholder')}
            required
            maxLength={200}
            className={`h-12 text-base ${fieldErrors.name ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ai("name")}`}
          />
          {fieldErrors.name && <p role="alert" className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="quantity">{t('form.quantity')}</Label>
          <Input
            id="quantity"
            type="number"
            inputMode="numeric"
            min="1"
            max="99999"
            value={form.quantity}
            onChange={(e) => handleChange("quantity", e.target.value)}
            className="h-12 text-base w-32"
          />
        </div>

        <div className="space-y-1.5">
          <Label>{tFields('category')}</Label>
          <CategoryPicker value={form.category} onChange={(v) => handleChange("category", v)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="brand">{tFields('brand')}</Label>
            <Input id="brand" value={form.brand} onChange={(e) => handleChange("brand", e.target.value)} placeholder={t('form.brandPlaceholder')} maxLength={100} className={`h-12 text-base ${fieldErrors.brand ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ai("brand")}`} />
            {fieldErrors.brand && <p role="alert" className="text-xs text-red-500 mt-1">{fieldErrors.brand}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="model">{tFields('model')}</Label>
            <Input id="model" value={form.model} onChange={(e) => handleChange("model", e.target.value)} placeholder={t('form.modelPlaceholder')} maxLength={100} className={`h-12 text-base ${fieldErrors.model ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ai("model")}`} />
            {fieldErrors.model && <p role="alert" className="text-xs text-red-500 mt-1">{fieldErrors.model}</p>}
          </div>
        </div>

        {properties.length > 0 && (
          <div className="space-y-1.5">
            <Label>{tFields('location')}</Label>
            <Select value={form.propertyId} onValueChange={(v) => { handleChange("propertyId", v); handleChange("location", ""); }}>
              <SelectTrigger className="h-12"><SelectValue placeholder={tCommon('optional')} /></SelectTrigger>
              <SelectContent>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* ── Location (only shown when a property is selected) ── */}
        {form.propertyId && (
          <div className="space-y-1.5">
            <Label>{tFields('room')}</Label>
            <LocationPicker value={form.location} onChange={(v) => handleChange("location", v)} propertyId={form.propertyId} />
          </div>
        )}
      </div>

      {/* ── Purchase price ────────────────────────────────── */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="purchasePrice">{tFields('price')}</Label>
          {priceLocked && (
            <button
              type="button"
              onClick={() => setPriceLocked(false)}
              title={t('form.priceLocked')}
              className="text-amber-500 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300 transition-colors"
            >
              <Lock className="w-3 h-3" />
            </button>
          )}
          {priceSearchActive && rrpIsEstimate === false && (
            <span title={t('form.priceFromWeb')}><Globe className="w-3 h-3 text-blue-500 dark:text-blue-400" /></span>
          )}
          {priceSearchActive && rrpIsEstimate === true && (
            <span title={t('form.priceEstimate')}><Sparkles className="w-3 h-3 text-violet-500 dark:text-violet-400" /></span>
          )}
        </div>
        <div className={priceSearchActive ? "grid grid-cols-2 gap-3" : ""}>
          <div className="space-y-1.5">
            <Input id="purchasePrice" type="number" inputMode="decimal" step="0.01" min="0" value={form.purchasePrice} onChange={(e) => handleChange("purchasePrice", e.target.value)} placeholder="0.00" className={`h-12 text-base ${fieldErrors.purchasePrice ? "border-red-500 bg-red-50 dark:bg-red-950/30" : priceLocked ? "border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/30" : ai("purchasePrice")}`} />
            {fieldErrors.purchasePrice && <p className="text-xs text-red-500 mt-1">{fieldErrors.purchasePrice}</p>}
            {form.purchasePrice && parseInt(form.quantity) > 1 && !isNaN(parseFloat(form.purchasePrice)) && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {tFields('totalPrice')}: {(parseFloat(form.purchasePrice) * Math.max(1, parseInt(form.quantity) || 1)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            )}
            {priceSearchActive && (form.name || form.brand || form.model) && (
              <button
                type="button"
                onClick={searchForPrice}
                disabled={rrpSearching}
                className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-300 disabled:opacity-50 mt-1"
              >
                <Sparkles className="w-3 h-3" />
                {rrpSearching ? t('form.searchingPrice') : t('form.aiPriceSearch')}
              </button>
            )}
            {priceSearchActive && rrpError && <p className="text-xs text-red-500 dark:text-red-400 mt-1">{rrpError}</p>}
          </div>
          {priceSearchActive && (
            <div className="space-y-2">
              {isAdmin && identifyTokens && (
                <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 px-3 py-2 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 flex-shrink-0" />
                  <span>{t('form.aiTokensSummary', { input: identifyTokens.input.toLocaleString(), output: identifyTokens.output.toLocaleString(), total: identifyTokens.total.toLocaleString() })}</span>
                </div>
              )}
              {isAdmin && rrpTokens && (
                <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 px-3 py-2 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                  <Globe className="w-3 h-3 flex-shrink-0" />
                  <span>{t('form.rrpTokensSummary', { input: rrpTokens.input.toLocaleString(), output: rrpTokens.output.toLocaleString(), total: rrpTokens.total.toLocaleString() })}</span>
                </div>
              )}
              {(rrpNote || rrpSources.length > 0) ? (
                <div className="rounded-lg bg-violet-50 dark:bg-violet-950/40 border border-violet-100 dark:border-violet-900 px-3 py-2.5 text-xs space-y-2 h-full">
                  <p className="font-medium text-violet-700 dark:text-violet-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    {t('form.priceSources')}
                  </p>
                  {rrpNote && <p className="text-violet-800 dark:text-violet-300">{rrpNote}</p>}
                  {rrpSources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-1 text-blue-600 dark:text-blue-400 underline underline-offset-2 break-all"
                    >
                      <ExternalLink className="w-3 h-3 flex-shrink-0 mt-0.5" />
                      {s.title || s.url}
                    </a>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-gray-200 dark:border-gray-700 px-3 py-2.5 text-xs text-gray-400 dark:text-gray-500 h-full flex items-start pt-8">
                  {t('form.noPriceSources')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Optional details toggle ───────────────────────── */}
      <button
        type="button"
        onClick={() => setShowMoreDetails((v) => !v)}
        className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors w-full"
      >
        <ChevronDown className={`w-4 h-4 transition-transform ${showMoreDetails ? "rotate-180" : ""}`} />
        {showMoreDetails ? t('form.fewerDetails') : t('form.moreDetails')}
      </button>

      {/* ── Optional details (collapsible) ───────────────── */}
      {showMoreDetails && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{tFields('condition')}</Label>
              <Select value={form.condition} onValueChange={(v) => handleChange("condition", v)}>
                <SelectTrigger className={`h-12 ${ai("condition")}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASSET_CONDITIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{tFields(`conditions.${c.value}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quantity">{t('form.quantity')}</Label>
              <Input
                id="quantity"
                type="number"
                inputMode="numeric"
                min="1"
                max="99999"
                value={form.quantity}
                onChange={(e) => handleChange("quantity", e.target.value)}
                className="h-12 text-base"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="serialNumber">{t('form.serialNumber')}</Label>
            <Input id="serialNumber" value={form.serialNumber} onChange={(e) => handleChange("serialNumber", e.target.value)} placeholder={tCommon('optional')} maxLength={100} className={`h-12 text-base ${fieldErrors.serialNumber ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ai("serialNumber")}`} />
            {fieldErrors.serialNumber && <p className="text-xs text-red-500 mt-1">{fieldErrors.serialNumber}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="purchaseDate">{tFields('purchaseDate')}</Label>
            <Input id="purchaseDate" type="date" value={form.purchaseDate} onChange={(e) => handleChange("purchaseDate", e.target.value)} className={`h-12 text-base ${fieldErrors.purchaseDate ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ""}`} />
            {fieldErrors.purchaseDate && <p className="text-xs text-red-500 mt-1">{fieldErrors.purchaseDate}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="warrantyExpiry">{tFields('warrantyExpiry')}</Label>
            <Input id="warrantyExpiry" type="date" value={form.warrantyExpiry} onChange={(e) => handleChange("warrantyExpiry", e.target.value)} className={`h-12 text-base ${fieldErrors.warrantyExpiry ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ""}`} />
            {fieldErrors.warrantyExpiry && <p className="text-xs text-red-500 mt-1">{fieldErrors.warrantyExpiry}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">{tFields('description')}</Label>
            <Textarea id="description" rows={3} value={form.description} onChange={(e) => handleChange("description", e.target.value)} placeholder={t('form.descriptionPlaceholder')} maxLength={5000} className={`text-base ${fieldErrors.description ? "border-red-500 bg-red-50 dark:bg-red-950/30" : ai("description")}`} />
            {fieldErrors.description && <p className="text-xs text-red-500 mt-1">{fieldErrors.description}</p>}
          </div>

          <div className="space-y-2">
            <Label>{tFields('tags')}</Label>
            <TagEditor
              assetId={asset?.id}
              initialTags={tags}
              onChange={mode === "create" ? setTags : undefined}
            />
          </div>
        </div>
      )}


      {/* ── Action bar ──────────────────────────────────────── */}
      <ActionBar label={tActions('toolbar')}>
        <ActionBarButton icon={X} label={tActions('cancel')} onClick={() => router.back()} />
        <ActionBarButton icon={Camera} label={tActions('camera')} title={tCamera('takePhoto')} onClick={() => cameraInputRef.current?.click()} />
        <ActionBarButton icon={ImagePlus} label={tActions('photos')} title={t('form.choosePhotos')} onClick={() => galleryInputRef.current?.click()} />
        {/* Photos still on the worklist (hidden when none are left to add) */}
        <WorklistPhotoPicker
          excludeIds={previewImages.flatMap((img) => (img.worklistId ? [img.worklistId] : []))}
          preferredLocation={form.location}
          onAdd={addWorklistPhotos}
        />
        {/* QR code — edit mode only, when the pref is on and none generated yet */}
        {mode === "edit" && asset && qrPrefEnabled && !qrEnabled && (
          <ActionBarButton icon={QrCode} label={tActions('qr')} onClick={generateQr} disabled={generatingQr} busy={generatingQr} />
        )}
        {/* AI identify — needs at least one photo, and the pref on */}
        {previewImages.length > 0 && showIdentifyButton && (
          <ActionBarButton icon={Sparkles} label={tActions('identify')} title={t('form.identifyAI')} onClick={identifyWithAI} disabled={!!identifyStatus} busy={!!identifyStatus} />
        )}
        <ActionBarButton
          type="submit"
          tone="primary"
          icon={Check}
          label={tActions('save')}
          title={saving ? tCommon('saving') : mode === "create" ? tNav('addAsset') : tCommon('save')}
          disabled={saving}
          busy={saving}
        />
      </ActionBar>
    </form>
  );
}
