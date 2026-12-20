"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Database, Download, Info, Loader2, Trash2, Upload, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Inventory = {
  name: string;
  label: string;
  size: number;
  modifiedAt: string;
  active: boolean;
  stats: { users: number; assets: number } | null;
};

function fmtSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function InventoriesTab() {
  const t = useTranslations("admin.workspaces");
  const tAdmin = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [items, setItems] = useState<Inventory[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [importName, setImportName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<{ name: string; typed: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function load() {
    const res = await fetch("/api/admin/databases");
    if (res.ok) setItems((await res.json()).inventories);
    else setError(t("loadFailed"));
  }
  // Load once on mount (load only reads stable setters and t).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  // Reload this list and the sidebar's inventory panel (server-rendered).
  function reloadAll() {
    load();
    router.refresh();
  }

  async function call(key: string, fn: () => Promise<Response>, onOk: (data: Record<string, unknown>) => void) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const res = await fn();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? tCommon("requestFailed"));
      onOk(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("requestFailed"));
    } finally {
      setBusy(null);
    }
  }

  function importFile(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) { setError(t("chooseFile")); return; }
    const fd = new FormData();
    fd.append("file", file);
    if (importName.trim()) fd.append("name", importName.trim());
    call("import", () => fetch("/api/admin/databases/import", { method: "POST", body: fd }), (d) => {
      setImportName("");
      if (fileRef.current) fileRef.current.value = "";
      const files = Number(d.uploadsAdded ?? 0);
      const name = String(d.name).replace(/\.db$/, "");
      setNotice(files ? t("importedWithFiles", { name, count: files }) : t("imported", { name }));
      reloadAll();
    });
  }

  function remove() {
    if (!confirmDelete) return;
    const { name, typed } = confirmDelete;
    call(`delete:${name}`, () => fetch(`/api/admin/databases/${encodeURIComponent(name)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: typed }),
    }), () => { setConfirmDelete(null); setNotice(t("deleted")); reloadAll(); });
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">{tAdmin("nav.workspaces")}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t.rich("intro", { b: (c) => <strong>{c}</strong> })}
        </p>
      </div>

      <div className="flex items-start gap-2 p-3 rounded-lg border text-sm bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          {t.rich("note", {
            b: (c) => <strong>{c}</strong>,
            em: (c) => <em>{c}</em>,
            link: (c) => <Link href="/admin?tab=backup" className="font-medium underline underline-offset-2 hover:text-blue-600 dark:hover:text-blue-200">{c}</Link>,
          })}
        </span>
      </div>

      {error && (
        <div className="p-3 rounded-lg border text-sm bg-red-50 border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400">{error}</div>
      )}
      {notice && !error && (
        <div className="p-3 rounded-lg border text-sm bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300">{notice}</div>
      )}

      {/* List */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm divide-y divide-gray-100 dark:divide-gray-800">
        {items === null ? (
          <div className="flex items-center gap-2 p-4 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> {tCommon("loading")}</div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-400 dark:text-gray-500">{t("empty")}</div>
        ) : items.map((inv) => (
          <div key={inv.name} className="p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <Database className="w-5 h-5 text-gray-300 dark:text-gray-600 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 dark:text-white truncate">
                  {inv.label}
                  {inv.active && <span className="ms-2 rounded-md px-2 py-0.5 text-xs font-medium bg-blue-600 text-white align-middle">{t("active")}</span>}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  {inv.stats ? `${t("stats", { items: inv.stats.assets, accounts: inv.stats.users })} · ` : ""}
                  {t("changed", { size: fmtSize(inv.size), date: new Date(inv.modifiedAt).toLocaleString() })}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" asChild>
                  <a href={`/api/admin/databases/${encodeURIComponent(inv.name)}/export`} download>
                    <Download className="w-4 h-4 me-1" /> {t("export")}
                  </a>
                </Button>
                {!inv.active && (
                  <Button size="sm" variant="ghost" className="text-red-600 dark:text-red-400" aria-label={tCommon("deleteNamed", { name: inv.label })}
                    onClick={() => setConfirmDelete({ name: inv.name, typed: "" })} disabled={busy !== null}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
            {confirmDelete?.name === inv.name && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-3">
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                <span className="text-xs text-red-700 dark:text-red-400">{t.rich("deleteConfirm", { name: inv.label, b: (c) => <strong>{c}</strong> })}</span>
                <Input className="h-8 w-40" value={confirmDelete.typed} onChange={(e) => setConfirmDelete({ name: inv.name, typed: e.target.value })} />
                <Button size="sm" variant="destructive" disabled={confirmDelete.typed !== inv.label || busy !== null} onClick={remove}>
                  {busy === `delete:${inv.name}` ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("delete")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>{tCommon("cancel")}</Button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Import */}
      <form onSubmit={importFile} className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm p-4 space-y-3">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2"><Upload className="w-4 h-4" /> {t("importTitle")}</h4>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {t.rich("importHelp", { b: (c) => <strong>{c}</strong> })}
        </p>
        <input ref={fileRef} type="file" accept=".zip,.db,application/zip" className="block text-sm text-gray-700 dark:text-gray-300" />
        <div className="flex flex-col sm:flex-row gap-2">
          <Input value={importName} onChange={(e) => setImportName(e.target.value)} placeholder={t("importNamePlaceholder")} maxLength={60} />
          <Button type="submit" variant="outline" disabled={busy !== null} className="w-full sm:w-auto">
            {busy === "import" ? <Loader2 className="w-4 h-4 animate-spin" /> : t("import")}
          </Button>
        </div>
      </form>
    </div>
  );
}
