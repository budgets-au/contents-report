"use client";
import Image from "next/image";

import { useState, useRef } from "react";
import { FileText, Loader2, Receipt, X, Paperclip } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslations } from "next-intl";

interface Document {
  id: string;
  type: string;
  filename: string;
  url: string;
  mimeType: string;
  size: number | null;
}

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ReceiptGallery({ assetId, initialDocuments, showDelete = false, readOnly = false }: { assetId: string; initialDocuments: Document[]; showDelete?: boolean; readOnly?: boolean }) {
  const t = useTranslations("assets");
  const tCommon = useTranslations("common");
  const [docs, setDocs] = useState(initialDocuments);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadType, setUploadType] = useState("receipt");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setUploading(true);
    setUploadError("");
    try {
      const fd = new FormData();
      fd.append("assetId", assetId);
      fd.append("type", uploadType);
      fd.append("file", file);
      const res = await fetch("/api/receipts", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? tCommon("uploadFailed"));
      setDocs((prev) => [...prev, data]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : tCommon("uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  async function deleteDoc(id: string, filename: string) {
    if (!confirm(t("receipts.deleteConfirm", { filename }))) return;
    setDeletingId(id);
    setDeleteError("");
    try {
      const res = await fetch("/api/receipts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? t("receipts.deleteFailed"));
      }
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : t("receipts.couldNotDelete"));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Receipt className="w-4 h-4" /> {t("receipts.heading")}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5 pt-0 space-y-3">
        {docs.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {docs.map((doc) => {
              const isPDF = doc.mimeType === "application/pdf";
              return (
                <div key={doc.id} className="relative flex flex-col items-center">
                  {isPDF ? (
                    <a href={doc.url} target="_blank" rel="noopener noreferrer"
                      className="flex flex-col items-center justify-center w-16 h-16 bg-red-50 border border-red-200 rounded-xl gap-1 hover:bg-red-100 transition-colors">
                      <FileText className="w-6 h-6 text-red-600" />
                      <span className="text-[9px] text-red-600 font-medium">PDF</span>
                    </a>
                  ) : (
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="relative block w-16 h-16">
                      <Image fill src={doc.url} alt={doc.filename} className="object-cover rounded-xl" sizes="64px" />
                    </a>
                  )}
                  {showDelete && (
                    <button
                      onClick={() => deleteDoc(doc.id, doc.type)}
                      disabled={deletingId === doc.id}
                      aria-label={t("receipts.deleteDoc", { type: doc.type })}
                      className="absolute -top-1.5 -end-1.5 w-5 h-5 bg-gray-700 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors"
                    >
                      {deletingId === doc.id
                        ? <Loader2 className="w-2.5 h-2.5 text-white animate-spin" />
                        : <X className="w-2.5 h-2.5 text-white" />}
                    </button>
                  )}
                  <p className="text-[9px] text-gray-400 dark:text-gray-500 mt-0.5 w-16 text-center truncate">{formatSize(doc.size)}</p>
                </div>
              );
            })}
          </div>
        )}

        {deleteError && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">{deleteError}</p>
        )}

        {!readOnly && <div className="flex gap-2 items-center">
          <Select value={uploadType} onValueChange={setUploadType}>
            <SelectTrigger className="h-9 w-32 text-sm flex-shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="receipt">{t("receipts.receipt")}</SelectItem>
              <SelectItem value="invoice">{t("receipts.invoice")}</SelectItem>
              <SelectItem value="warranty">{t("receipts.warranty")}</SelectItem>
              <SelectItem value="manual">{t("receipts.manual")}</SelectItem>
              <SelectItem value="other">{t("receipts.other")}</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex-shrink-0 w-9 px-0" aria-label={uploading ? tCommon("uploading") : undefined}>
            {uploading
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Paperclip className="w-4 h-4" />}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
          />
        </div>}

        {uploadError && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">{uploadError}</p>
        )}

        {docs.length === 0 && !uploadError && (
          <p className="text-xs text-gray-400 dark:text-gray-500 text-center">{t("receipts.noDocuments")}</p>
        )}
      </CardContent>
    </Card>
  );
}
