"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Download, Info, Loader2, Upload, AlertTriangle, DatabaseBackup, Trash2, RotateCcw, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface BackupInfo {
  filename: string;
  size: number;
  created_at: string;
  kind: "manual" | "auto" | "pre-restore";
}

function fmtSize(n: number) {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" });
}
const KIND_STYLE: Record<BackupInfo["kind"], string> = {
  manual: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  auto: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  "pre-restore": "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
};

const KIND_LABEL: Record<BackupInfo["kind"], "kindManual" | "kindAuto" | "kindPreRestore"> = {
  manual: "kindManual",
  auto: "kindAuto",
  "pre-restore": "kindPreRestore",
};
// The word typed to confirm a restore — sent to the server as-is, never translated.
const CONFIRM_WORD = "RESTORE";

export function BackupTab() {
  const t = useTranslations("admin.backup");
  const tCommon = useTranslations("common");
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [retention, setRetention] = useState(7);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [msg, setMsg] = useState("");      // restore: replaces the tab while reloading
  const [notice, setNotice] = useState(""); // inline success message
  const [error, setError] = useState("");

  // upload restore
  const [file, setFile] = useState<File | null>(null);
  const [uploadConfirm, setUploadConfirm] = useState("");
  const [uploading, setUploading] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/backup");
    if (res.ok) {
      const d = await res.json();
      setBackups(d.backups ?? []);
      setRetention(d.retention ?? 7);
    }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function createNow() {
    setCreating(true); setError(""); setNotice("");
    const res = await fetch("/api/admin/backup", { method: "POST" });
    if (res.ok) { await load(); setNotice(t("created")); }
    else { const d = await res.json().catch(() => ({})); setError(d.error ?? t("failed")); }
    setCreating(false);
  }

  async function del(filename: string) {
    await fetch(`/api/admin/backup/${encodeURIComponent(filename)}`, { method: "DELETE" });
    setBackups((prev) => prev.filter((b) => b.filename !== filename));
  }

  async function restore(filename: string) {
    if (confirmText !== "RESTORE") return;
    setRestoringId(filename); setError("");
    const res = await fetch(`/api/admin/backup/${encodeURIComponent(filename)}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: "RESTORE" }),
    });
    if (res.ok) { setMsg(t("restoreApplied")); setTimeout(() => window.location.reload(), 800); }
    else { const d = await res.json().catch(() => ({})); setError(d.error ?? t("restoreFailed")); setRestoringId(null); }
  }

  async function uploadRestore(e: React.FormEvent) {
    e.preventDefault();
    if (!file || uploadConfirm !== "RESTORE") return;
    setUploading(true); setError("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("confirm", "RESTORE");
    const res = await fetch("/api/admin/backup/restore", { method: "POST", body: fd });
    if (res.ok) { setMsg(t("restoreApplied")); setTimeout(() => window.location.reload(), 800); }
    else { const d = await res.json().catch(() => ({})); setError(d.error ?? t("restoreFailed")); setUploading(false); }
  }

  if (msg) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-green-700 dark:text-green-400">{msg}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 p-3 rounded-lg border text-sm bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          {t.rich("note", {
            b: (c) => <strong>{c}</strong>,
            link: (c) => <Link href="/admin?tab=inventories" className="font-medium underline underline-offset-2 hover:text-blue-600 dark:hover:text-blue-200">{c}</Link>,
          })}
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><DatabaseBackup className="w-4 h-4" /> {t("title")}</CardTitle>
          <CardDescription>{t("description", { count: retention })}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Button onClick={createNow} disabled={creating}>
              {creating ? <><Loader2 className="w-4 h-4 me-2 animate-spin" /> {t("backingUp")}</> : <><DatabaseBackup className="w-4 h-4 me-2" /> {t("backUpNow")}</>}
            </Button>
            <Button variant="outline" size="icon" onClick={() => { setLoading(true); load(); }} aria-label={t("refresh")} title={t("refresh")}><RefreshCw className="w-4 h-4" /></Button>
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          {notice && !error && <p role="status" className="text-xs text-green-700 dark:text-green-400">{notice}</p>}

          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
          ) : backups.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-500">{t("empty")}</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
              {backups.map((b) => (
                <li key={b.filename} className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-900 dark:text-gray-100">{fmtDate(b.created_at)}</span>
                        <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${KIND_STYLE[b.kind]}`}>{t(KIND_LABEL[b.kind])}</span>
                      </div>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{fmtSize(b.size)} · {b.filename}</p>
                    </div>
                    <a href={`/api/admin/backup/${encodeURIComponent(b.filename)}`} download title={t("download")} aria-label={t("download")} className="text-gray-400 hover:text-blue-600 p-1"><Download className="w-4 h-4" /></a>
                    <button onClick={() => { setConfirmId(b.filename); setConfirmText(""); setError(""); }} title={t("restore")} aria-label={t("restore")} className="text-gray-400 hover:text-amber-600 p-1"><RotateCcw className="w-4 h-4" /></button>
                    <button onClick={() => del(b.filename)} title={tCommon("delete")} aria-label={tCommon("delete")} className="text-gray-400 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  {confirmId === b.filename && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                      <span className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> {t("restoreConfirm", { word: CONFIRM_WORD })}</span>
                      <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESTORE" className="h-8 w-28 text-sm" />
                      <Button size="sm" variant="destructive" disabled={confirmText !== "RESTORE" || restoringId === b.filename} onClick={() => restore(b.filename)}>
                        {restoringId === b.filename ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t("restore")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setConfirmId(null)}>{tCommon("cancel")}</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Upload className="w-4 h-4" /> {t("fileTitle")}</CardTitle>
          <CardDescription>{t.rich("fileDescription", { code: (c) => <code>{c}</code> })}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-400">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{t.rich("fileWarning", { b: (c) => <strong>{c}</strong> })}</span>
          </div>
          <form onSubmit={uploadRestore} className="space-y-3">
            <input
              type="file"
              accept=".zip,application/zip"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block text-sm text-gray-600 dark:text-gray-400 file:me-3 file:rounded-md file:border-0 file:bg-gray-100 dark:file:bg-gray-800 file:px-3 file:py-1.5 file:text-sm"
            />
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.rich("typeToConfirm", { word: CONFIRM_WORD, code: (c) => <code>{c}</code> })}</label>
              <Input value={uploadConfirm} onChange={(e) => setUploadConfirm(e.target.value)} placeholder="RESTORE" className="max-w-xs" />
            </div>
            <Button type="submit" variant="destructive" disabled={uploading || !file || uploadConfirm !== "RESTORE"}>
              {uploading ? <><Loader2 className="w-4 h-4 me-2 animate-spin" /> {t("restoring")}</> : t("restore")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
