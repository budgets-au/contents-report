"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Loader2, Pencil, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

type Category = { id: string; name: string; icon: string; isSystem: boolean; count: number };

export function CategoryEditor() {
  const t = useTranslations("categoryEditor");
  const tCommon = useTranslations("common");
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState("📦");
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [iconError, setIconError] = useState("");

  useEffect(() => {
    fetch("/api/categories?counts=1")
      .then((r) => r.json())
      .then((d) => setCategories(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, []);

  function isValidEmoji(val: string): boolean {
    if (val === "") return true;
    // Check the first code point is in an emoji range
    const cp = val.codePointAt(0);
    if (cp === undefined) return false;
    // Common emoji ranges: Emoticons, Misc Symbols, Dingbats, Supplemental Symbols, Regional indicators, Enclosed Alphanumeric Supplement
    return (
      (cp >= 0x1F600 && cp <= 0x1FAFF) || // Emoticons, symbols, etc.
      (cp >= 0x2600 && cp <= 0x27BF)  ||  // Misc symbols, Dingbats
      (cp >= 0x1F300 && cp <= 0x1F5FF) || // Misc symbols and pictographs
      (cp >= 0x1F900 && cp <= 0x1F9FF) || // Supplemental symbols
      (cp >= 0x1FA00 && cp <= 0x1FA6F) || // Chess symbols
      (cp >= 0x1FA70 && cp <= 0x1FAFF) || // Symbols and pictographs extended
      (cp >= 0x231A && cp <= 0x231B)   || // Watch, hourglass
      (cp >= 0x2328 && cp <= 0x232A)   || // Keyboard
      (cp >= 0x23CF && cp <= 0x23FF)   || // Symbols
      (cp >= 0x25AA && cp <= 0x27BF)   || // Geometric/Dingbats
      (cp >= 0x2B00 && cp <= 0x2BFF)      // Misc symbols arrows
    );
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditIcon(cat.icon);
    setError("");
    setIconError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setError("");
    setIconError("");
  }

  async function handleSaveEdit(id: string) {
    const name = editName.trim();
    if (!name) return;
    if (!isValidEmoji(editIcon)) { setIconError(t("errorNotEmoji")); return; }
    setSavingId(id);
    setError("");
    setIconError("");
    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, icon: editIcon }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? tCommon("saveFailed")); return; }
      setCategories((prev) => prev.map((c) => c.id === id ? data : c));
      setEditingId(null);
    } catch {
      setError(t("errorSaveCategoryFailed"));
    } finally {
      setSavingId(null);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (!isValidEmoji(newIcon)) { setIconError(t("errorNotEmoji")); return; }
    setError("");
    setIconError("");
    setAdding(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, icon: newIcon }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? tCommon("addFailed")); return; }
      setCategories((prev) => [...prev, { ...data, count: 0 }]);
      setNewName("");
      setNewIcon("📦");
    } catch {
      setError(t("errorAddCategoryFailed"));
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(t("deleteConfirm", { name }))) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      if (res.ok) setCategories((prev) => prev.filter((c) => c.id !== id));
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        {categories.map((cat) => (
          <div key={cat.id} className="rounded-lg bg-gray-50 dark:bg-gray-900 group">
            {editingId === cat.id ? (
              <div className="flex flex-col gap-1 px-3 py-2">
              <div className="flex items-center gap-2">
                <Input
                  value={editIcon}
                  onChange={(e) => { setEditIcon(e.target.value); if (!isValidEmoji(e.target.value)) { setIconError(t("errorNotEmoji")); } else { setIconError(""); } }}
                  onBlur={(e) => { if (!isValidEmoji(e.target.value)) setIconError(t("errorNotEmoji")); else setIconError(""); }}
                  maxLength={4}
                  className={`h-8 text-sm w-14 flex-shrink-0 text-center px-1 ${iconError ? "border-red-500" : ""}`}
                />
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={50}
                  className="h-8 text-sm flex-1"
                  autoFocus
                  onKeyDown={(e) => { if (e.key === "Enter") handleSaveEdit(cat.id); if (e.key === "Escape") cancelEdit(); }}
                />
                <button
                  onClick={() => handleSaveEdit(cat.id)}
                  disabled={savingId === cat.id || !editName.trim()}
                  className="text-green-600 hover:text-green-700 p-1 rounded disabled:opacity-50"
                  aria-label={tCommon("editNamed", { name: cat.name })}
                >
                  {savingId === cat.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </button>
                <button onClick={cancelEdit} className="text-gray-400 hover:text-gray-600 p-1 rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {iconError && <p className="text-xs text-red-500 ps-16">{iconError}</p>}
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2">
                <span className="text-base w-6 text-center flex-shrink-0">{cat.icon}</span>
                <span className="text-sm text-gray-800 dark:text-gray-200 flex-1">{cat.name}</span>
                <span className="text-xs text-gray-400 dark:text-gray-500 w-16 text-end flex-shrink-0">
                  {tCommon("itemCount", { count: cat.count })}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => startEdit(cat)}
                    className="text-gray-400 hover:text-blue-500 p-1 rounded"
                    aria-label={tCommon("editNamed", { name: cat.name })}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(cat.id, cat.name)}
                    disabled={deletingId === cat.id}
                    className="text-gray-400 hover:text-red-500 p-1 rounded disabled:opacity-50"
                    aria-label={tCommon("deleteNamed", { name: cat.name })}
                  >
                    {deletingId === cat.id
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      {/* Add new */}
      {iconError && <p className="text-xs text-red-500">{iconError}</p>}
      <form onSubmit={handleAdd} className="flex gap-2">
        <Input
          value={newIcon}
          onChange={(e) => { setNewIcon(e.target.value); if (!isValidEmoji(e.target.value)) { setIconError(t("errorNotEmoji")); } else { setIconError(""); } }}
          onBlur={(e) => { if (!isValidEmoji(e.target.value)) setIconError(t("errorNotEmoji")); else setIconError(""); }}
          placeholder="📦"
          maxLength={4}
          className={`h-9 text-sm w-16 flex-shrink-0 text-center ${iconError ? "border-red-500" : ""}`}
          title={t("emojiTitle")}
        />
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t("namePlaceholder")}
          maxLength={50}
          className="h-9 text-sm flex-1"
        />
        <Button type="submit" size="sm" disabled={adding || !newName.trim()} className="flex-shrink-0">
          {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
        </Button>
      </form>
    </div>
  );
}
