"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, Trash2, BookOpen, PlusCircle, Pencil, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslations } from "next-intl";

type JournalEntry = { id: string; content: string; createdAt: string };

function formatEntryDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) +
    " · " + d.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" });
}

function EntryRow({
  assetId,
  entry,
  onUpdate,
  onDelete,
  readOnly = false,
}: {
  assetId: string;
  readOnly?: boolean;
  entry: JournalEntry;
  onUpdate: (updated: JournalEntry) => void;
  onDelete: (id: string) => void;
}) {
  const t = useTranslations("journal");
  const tCommon = useTranslations("common");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const editRef = useRef<HTMLTextAreaElement>(null);

  function startEdit() {
    setDraft(entry.content);
    setEditing(true);
    setError("");
    setTimeout(() => {
      editRef.current?.focus();
      editRef.current?.setSelectionRange(draft.length, draft.length);
    }, 0);
  }

  function cancelEdit() {
    setEditing(false);
    setError("");
  }

  async function saveEdit() {
    if (!draft.trim() || draft.trim() === entry.content) { setEditing(false); return; }
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/assets/${assetId}/journal/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: draft.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? tCommon("saveFailed"));
      }
      const updated = await res.json();
      onUpdate(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(t("deleteConfirm"))) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/assets/${assetId}/journal/${entry.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? tCommon("deleteFailed"));
      }
      onDelete(entry.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("deleteFailed"));
      setDeleting(false);
    }
  }

  return (
    <div className="group relative bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">
      <p className="text-xs text-gray-400 mb-1">{formatEntryDate(entry.createdAt)}</p>

      {editing ? (
        <div className="space-y-2">
          <textarea
            ref={editRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={Math.max(3, draft.split("\n").length)}
            maxLength={5000}
            className="w-full rounded-lg border border-blue-400 dark:border-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={saveEdit}
              disabled={saving || !draft.trim()}
              aria-busy={saving}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> : <Check className="w-3 h-3" aria-hidden="true" />}
              {tCommon("save")}
            </button>
            <button
              onClick={cancelEdit}
              disabled={saving}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-xs hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <X className="w-3 h-3" aria-hidden="true" /> {tCommon("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed pe-14">
            {entry.content}
          </p>
          {!readOnly && <div className="absolute top-2 end-2 flex gap-0.5">
            <button
              onClick={startEdit}
              aria-label={t("editNote")}
              className="p-2 rounded text-gray-300 hover:text-blue-500 dark:text-gray-600 dark:hover:text-blue-400 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              aria-busy={deleting}
              aria-label={t("deleteNote")}
              className="p-2 rounded text-gray-300 hover:text-red-500 dark:text-gray-600 dark:hover:text-red-400 transition-colors"
            >
              {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          </div>}
          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1">{error}</p>}
        </>
      )}
    </div>
  );
}

export function AssetJournal({ assetId, readOnly = false }: { assetId: string; readOnly?: boolean }) {
  const t = useTranslations("journal");
  const tCommon = useTranslations("common");
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [legacyNote, setLegacyNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch(`/api/assets/${assetId}/journal`)
      .then((r) => r.json())
      .then((d) => { setEntries(d.entries ?? []); setLegacyNote(d.legacyNote ?? null); })
      .finally(() => setLoading(false));
  }, [assetId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/assets/${assetId}/journal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? t("failedSaveEntry"));
      }
      const entry = await res.json();
      setEntries((prev) => [entry, ...prev]);
      setText("");
      textareaRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <BookOpen className="w-4 h-4" /> {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add entry form */}
        {!readOnly && <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("addPlaceholder")}
            rows={3}
            maxLength={5000}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <Button type="submit" size="sm" disabled={!text.trim() || saving} className="w-full">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin me-1" /> : <PlusCircle className="w-3.5 h-3.5 me-1" />}
            {saving ? tCommon("saving") : t("addNote")}
          </Button>
        </form>}

        {/* Entries */}
        {loading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <EntryRow
                key={entry.id}
                assetId={assetId}
                entry={entry}
                onUpdate={(updated) => setEntries((prev) => prev.map((e) => e.id === updated.id ? updated : e))}
                onDelete={(id) => setEntries((prev) => prev.filter((e) => e.id !== id))}
                readOnly={readOnly}
              />
            ))}

            {/* Legacy notes field shown as a pinned entry */}
            {legacyNote && (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg p-3">
                <p className="text-xs text-yellow-600 dark:text-yellow-400 mb-1">{t("previousNote")}</p>
                <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed">{legacyNote}</p>
              </div>
            )}

            {entries.length === 0 && !legacyNote && (
              <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-2">{t("noNotes")}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
