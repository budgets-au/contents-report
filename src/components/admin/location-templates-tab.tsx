"use client";

import { useState } from "react";
import { Plus, Trash2, Loader2, Pencil, Check, X, MapPin, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslations } from "next-intl";

type TemplateItem = { id: string; name: string; sortOrder: number };
type Template = { id: string; name: string; description: string | null; items: TemplateItem[] };

export function LocationTemplatesTab({ initialTemplates }: { initialTemplates: Template[] }) {
  const t = useTranslations("locationTemplates");
  const tCommon = useTranslations("common");
  const tAdmin = useTranslations("admin.templates");
  const [templates, setTemplates] = useState(initialTemplates);
  const [expandedId, setExpandedId] = useState<string | null>(templates[0]?.id ?? null);

  // New template form
  const [newTmplName, setNewTmplName] = useState("");
  const [newTmplDesc, setNewTmplDesc] = useState("");
  const [addingTmpl, setAddingTmpl] = useState(false);
  const [tmplError, setTmplError] = useState("");

  // Edit template
  const [editTmplId, setEditTmplId] = useState<string | null>(null);
  const [editTmplName, setEditTmplName] = useState("");
  const [editTmplDesc, setEditTmplDesc] = useState("");
  const [savingTmplId, setSavingTmplId] = useState<string | null>(null);
  const [deletingTmplId, setDeletingTmplId] = useState<string | null>(null);

  // New item per-template
  const [newItemName, setNewItemName] = useState<Record<string, string>>({});
  const [addingItemId, setAddingItemId] = useState<string | null>(null);
  const [itemError, setItemError] = useState<Record<string, string>>({});

  // Edit item
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState("");
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  async function addTemplate(e: React.FormEvent) {
    e.preventDefault();
    const name = newTmplName.trim();
    if (!name) return;
    setAddingTmpl(true);
    setTmplError("");
    const res = await fetch("/api/admin/location-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: newTmplDesc.trim() || null }),
    });
    const data = await res.json();
    if (!res.ok) { setTmplError(data.error ?? tCommon("addFailed")); setAddingTmpl(false); return; }
    setTemplates((prev) => [...prev, data]);
    setExpandedId(data.id);
    setNewTmplName("");
    setNewTmplDesc("");
    setAddingTmpl(false);
  }

  function startEditTmpl(tmpl: Template) {
    setEditTmplId(tmpl.id);
    setEditTmplName(tmpl.name);
    setEditTmplDesc(tmpl.description ?? "");
  }

  async function saveEditTmpl(id: string) {
    const name = editTmplName.trim();
    if (!name) return;
    setSavingTmplId(id);
    const res = await fetch(`/api/admin/location-templates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: editTmplDesc.trim() || null }),
    });
    const data = await res.json();
    if (res.ok) {
      setTemplates((prev) => prev.map((t) => t.id === id ? { ...t, name: data.name, description: data.description } : t));
      setEditTmplId(null);
    }
    setSavingTmplId(null);
  }

  async function deleteTemplate(id: string) {
    if (!confirm(t("deleteConfirm"))) return;
    setDeletingTmplId(id);
    await fetch(`/api/admin/location-templates/${id}`, { method: "DELETE" });
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    if (expandedId === id) setExpandedId(null);
    setDeletingTmplId(null);
  }

  async function addItem(templateId: string) {
    const name = (newItemName[templateId] ?? "").trim();
    if (!name) return;
    setAddingItemId(templateId);
    setItemError((prev) => ({ ...prev, [templateId]: "" }));
    const res = await fetch(`/api/admin/location-templates/${templateId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setItemError((prev) => ({ ...prev, [templateId]: data.error ?? tAdmin("failed") }));
    } else {
      setTemplates((prev) =>
        prev.map((t) => t.id === templateId ? { ...t, items: [...t.items, data] } : t)
      );
      setNewItemName((prev) => ({ ...prev, [templateId]: "" }));
    }
    setAddingItemId(null);
  }

  function startEditItem(item: TemplateItem) {
    setEditItemId(item.id);
    setEditItemName(item.name);
  }

  async function saveEditItem(templateId: string, itemId: string) {
    const name = editItemName.trim();
    if (!name) return;
    setSavingItemId(itemId);
    const res = await fetch(`/api/admin/location-templates/${templateId}/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      setTemplates((prev) =>
        prev.map((t) => t.id === templateId
          ? { ...t, items: t.items.map((i) => i.id === itemId ? { ...i, name: data.name } : i) }
          : t
        )
      );
      setEditItemId(null);
    }
    setSavingItemId(null);
  }

  async function deleteItem(templateId: string, itemId: string) {
    setDeletingItemId(itemId);
    await fetch(`/api/admin/location-templates/${templateId}/items/${itemId}`, { method: "DELETE" });
    setTemplates((prev) =>
      prev.map((t) => t.id === templateId ? { ...t, items: t.items.filter((i) => i.id !== itemId) } : t)
    );
    setDeletingItemId(null);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("description")}
      </p>

      {templates.map((tmpl) => (
        <Card key={tmpl.id}>
          <CardHeader className="p-4 pb-0">
            <div className="flex items-start gap-2">
              <button
                onClick={() => setExpandedId(expandedId === tmpl.id ? null : tmpl.id)}
                className="mt-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                {expandedId === tmpl.id
                  ? <ChevronDown className="w-4 h-4" />
                  : <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                }
              </button>

              {editTmplId === tmpl.id ? (
                <div className="flex-1 space-y-2">
                  <Input
                    value={editTmplName}
                    onChange={(e) => setEditTmplName(e.target.value)}
                    className="h-8 text-sm font-semibold"
                    autoFocus
                    maxLength={100}
                  />
                  <Input
                    value={editTmplDesc}
                    onChange={(e) => setEditTmplDesc(e.target.value)}
                    placeholder={t("descriptionPlaceholder")}
                    className="h-8 text-sm"
                    maxLength={200}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => saveEditTmpl(tmpl.id)} disabled={savingTmplId === tmpl.id || !editTmplName.trim()}>
                      {savingTmplId === tmpl.id ? <Loader2 className="w-3.5 h-3.5 animate-spin me-1" /> : <Check className="w-3.5 h-3.5 me-1" />}
                      {tCommon("save")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditTmplId(null)}>
                      <X className="w-3.5 h-3.5 me-1" /> {tCommon("cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-sm font-semibold">{tmpl.name}</CardTitle>
                  {tmpl.description && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{tmpl.description}</p>
                  )}
                </div>
              )}

              {editTmplId !== tmpl.id && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => startEditTmpl(tmpl)} className="p-1 text-gray-400 hover:text-blue-500 rounded">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteTemplate(tmpl.id)}
                    disabled={deletingTmplId === tmpl.id}
                    className="p-1 text-gray-400 hover:text-red-500 rounded disabled:opacity-50"
                  >
                    {deletingTmplId === tmpl.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
          </CardHeader>

          {expandedId === tmpl.id && (
            <CardContent className="p-4 pt-3 space-y-2">
              <div className="space-y-1">
                {tmpl.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-900">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                    {editItemId === item.id ? (
                      <>
                        <input
                          value={editItemName}
                          onChange={(e) => setEditItemName(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") saveEditItem(tmpl.id, item.id); else if (e.key === "Escape") setEditItemId(null); }}
                          className="flex-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                          maxLength={100}
                          autoFocus
                        />
                        <button onClick={() => saveEditItem(tmpl.id, item.id)} disabled={savingItemId === item.id} className="text-blue-600 hover:text-blue-700 p-0.5 rounded">
                          {savingItemId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => setEditItemId(null)} className="text-gray-400 hover:text-gray-600 p-0.5 rounded">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 text-sm text-gray-800 dark:text-gray-200">{item.name}</span>
                        <button onClick={() => startEditItem(item)} className="text-gray-400 hover:text-blue-500 p-0.5 rounded">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteItem(tmpl.id, item.id)}
                          disabled={deletingItemId === item.id}
                          className="text-gray-400 hover:text-red-500 p-0.5 rounded disabled:opacity-50"
                        >
                          {deletingItemId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* Add item */}
              <div className="flex gap-2">
                <Input
                  value={newItemName[tmpl.id] ?? ""}
                  onChange={(e) => setNewItemName((prev) => ({ ...prev, [tmpl.id]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(tmpl.id); } }}
                  placeholder={t("addItemPlaceholder")}
                  maxLength={100}
                  className="h-8 text-sm"
                />
                <Button
                  size="sm"
                  onClick={() => addItem(tmpl.id)}
                  disabled={addingItemId === tmpl.id || !(newItemName[tmpl.id] ?? "").trim()}
                  className="flex-shrink-0"
                >
                  {addingItemId === tmpl.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                </Button>
              </div>
              {itemError[tmpl.id] && <p className="text-xs text-red-500">{itemError[tmpl.id]}</p>}
            </CardContent>
          )}
        </Card>
      ))}

      {/* Add new template */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={addTemplate} className="space-y-2">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("addTemplate")}</p>
            <Input
              value={newTmplName}
              onChange={(e) => setNewTmplName(e.target.value)}
              placeholder={t("templateNamePlaceholder")}
              maxLength={100}
              className="h-9 text-sm"
            />
            <Input
              value={newTmplDesc}
              onChange={(e) => setNewTmplDesc(e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              maxLength={200}
              className="h-9 text-sm"
            />
            {tmplError && <p className="text-xs text-red-500">{tmplError}</p>}
            <Button type="submit" size="sm" disabled={addingTmpl || !newTmplName.trim()}>
              {addingTmpl ? <Loader2 className="w-4 h-4 animate-spin me-1" /> : <Plus className="w-4 h-4 me-1" />}
              {t("addTemplate")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
