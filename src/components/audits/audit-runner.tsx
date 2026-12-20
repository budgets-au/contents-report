"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Check, Plus, Loader2, CheckCircle2, X, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";

interface Item {
  id: string;
  checked: boolean;
  name: string;
  detail: string;
  qty: number;
  imageUrl: string | null;
}

function Thumb({ url }: { url: string | null }) {
  return (
    <div className="relative w-9 h-9 shrink-0 overflow-hidden rounded bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
      {url ? <Image fill src={url} alt="" className="object-cover" sizes="36px" /> : <Package className="w-4 h-4 text-gray-400" />}
    </div>
  );
}

export function AuditRunner({
  auditId,
  initialItems,
  editable,
  note,
  extraActions,
}: {
  auditId: string;
  initialItems: Item[];
  editable: boolean;
  note: string | null;
  /** More ActionBar buttons for the running audit's bar (e.g. Delete). */
  extraActions?: ReactNode;
}) {
  const router = useRouter();
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const t = useTranslations("audits.runner");
  const tFields = useTranslations("fields");
  const [items, setItems] = useState<Item[]>(initialItems);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [savingNew, setSavingNew] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");

  const present = items.filter((i) => i.checked).length;
  const total = items.length;
  const missing = items.filter((i) => !i.checked);

  async function toggle(item: Item) {
    if (!editable) return;
    const next = !item.checked;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked: next } : i)));
    const res = await fetch(`/api/audits/${auditId}/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checked: next }),
    });
    if (!res.ok) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked: !next } : i)));
      setError(t("tickFailed"));
    }
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSavingNew(true);
    setError("");
    let stagedImages: { url: string; size: number }[] = [];
    if (newFile) {
      const fd = new FormData();
      fd.append("files", newFile);
      const sres = await fetch("/api/upload/stage", { method: "POST", body: fd });
      if (sres.ok) stagedImages = (await sres.json()).staged ?? [];
    }
    const res = await fetch(`/api/audits/${auditId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim(), stagedImages }),
    });
    if (res.ok) {
      const d = await res.json();
      setItems((prev) => [{ id: d.itemId, checked: true, name: d.name, detail: t("foundDuringAudit"), qty: 1, imageUrl: stagedImages[0]?.url ?? null }, ...prev]);
      setNewName("");
      setNewFile(null);
      setAdding(false);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? t("addFailed"));
    }
    setSavingNew(false);
  }

  async function complete() {
    setCompleting(true);
    setError("");
    const res = await fetch(`/api/audits/${auditId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    if (res.ok) {
      router.push("/audits");
      router.refresh();
    } else {
      setError(t("completeFailed"));
      setCompleting(false);
    }
  }

  // ── Read-only record (completed, or view-only access) ──────────────────────
  if (!editable) {
    const box = (checkedState: boolean) => (
      <span className={`w-5 h-5 shrink-0 rounded-sm border-2 flex items-center justify-center ${checkedState ? "bg-gray-800 border-gray-800 dark:bg-gray-200 dark:border-gray-200" : "border-gray-500"}`}>
        {checkedState && <Check className="w-3.5 h-3.5 text-white dark:text-gray-900" />}
      </span>
    );
    const Row = ({ i }: { i: Item }) => (
      <li className="flex items-center gap-3 py-2 border-b border-gray-100 dark:border-gray-800 break-inside-avoid">
        {box(i.checked)}
        <Thumb url={i.imageUrl} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{i.qty > 1 && <span className="text-gray-500 font-normal">{i.qty} × </span>}{i.name}</p>
          {i.detail && <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{i.detail}</p>}
        </div>
      </li>
    );
    return (
      <div className="space-y-6">
        {note && <p className="text-sm text-gray-600 dark:text-gray-300 border-s-2 border-gray-300 dark:border-gray-600 ps-3">{note}</p>}
        <div className="text-sm text-gray-600 dark:text-gray-300">{t.rich("summary", { present, missing: missing.length, total, b: (c) => <span className="font-semibold">{c}</span> })}</div>
        <section>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">{t("presentHeading")}</h3>
          <ul>{items.filter((i) => i.checked).map((i) => <Row key={i.id} i={i} />)}</ul>
        </section>
        {missing.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">{t("missingHeading")}</h3>
            <ul>{missing.map((i) => <Row key={i.id} i={i} />)}</ul>
          </section>
        )}
      </div>
    );
  }

  // ── Interactive audit ──────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-gray-600 dark:text-gray-300">{t.rich("progress", { present, total, b: (c) => <span className="font-semibold text-gray-900 dark:text-white">{c}</span> })}</p>
      </div>

      {adding && (
        <form onSubmit={addItem} className="flex flex-wrap items-end gap-2 p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40">
          <div className="flex-1 min-w-[160px] space-y-1">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400">{tFields("itemName")}</label>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("itemPlaceholder")} autoFocus className="h-9" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400">{t("photoOptional")}</label>
            <input type="file" accept="image/*" capture="environment" onChange={(e) => setNewFile(e.target.files?.[0] ?? null)} className="block text-xs text-gray-600 dark:text-gray-400 file:me-2 file:rounded file:border-0 file:bg-gray-200 dark:file:bg-gray-700 file:px-2 file:py-1" />
          </div>
          <Button type="submit" size="sm" disabled={savingNew || !newName.trim()}>{savingNew ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("add")}</Button>
          <Button type="button" size="sm" variant="ghost" aria-label={tCommon("cancel")} title={tCommon("cancel")} onClick={() => { setAdding(false); setNewName(""); setNewFile(null); }}><X className="w-4 h-4" /></Button>
        </form>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-gray-400 dark:text-gray-500 py-6 text-center">{t("emptyRoom")}</p>
      ) : (
        <ul className="border border-gray-200 dark:border-gray-700 rounded-lg divide-y divide-gray-100 dark:divide-gray-800 overflow-hidden">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => toggle(item)} className={`w-full flex items-center gap-3 p-3 text-start transition-colors ${item.checked ? "bg-green-50 dark:bg-green-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-800/50"}`}>
                <span className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${item.checked ? "bg-green-600 border-green-600" : "border-gray-400 dark:border-gray-500"}`}>
                  {item.checked && <Check className="w-4 h-4 text-white" />}
                </span>
                <Thumb url={item.imageUrl} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{item.qty > 1 && <span className="text-gray-500 font-normal">{item.qty} × </span>}{item.name}</p>
                  {item.detail && <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{item.detail}</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ActionBar label={tActions("toolbar")}>
        {extraActions}
        <ActionBarButton icon={Plus} label={tActions("addFound")} active={adding} onClick={() => { setAdding((a) => !a); setError(""); }} />
        <ActionBarButton tone="primary" icon={CheckCircle2} label={tActions("complete")} title={completing ? t("completing") : tActions("complete")} onClick={complete} disabled={completing} busy={completing} />
      </ActionBar>
    </div>
  );
}
