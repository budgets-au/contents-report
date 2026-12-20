"use client";

import { useState, useEffect, useRef } from "react";
import { Plus, Trash2, Loader2, MapPin, Pencil, Check, X, Building2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslations } from "next-intl";

type Location = { id: string; name: string };
type Property = { id: string; name: string };

export function LocationEditor({ propertyId: externalPropertyId }: { propertyId?: string } = {}) {
  const t = useTranslations("locationEditor");
  const tCommon = useTranslations("common");
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState(externalPropertyId ?? "");
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editError, setEditError] = useState("");
  const [error, setError] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // If driven by an external propertyId, skip fetching the property list
    if (externalPropertyId) return;
    fetch("/api/properties")
      .then((r) => r.json())
      .then((d) => {
        const props = Array.isArray(d) ? d : [];
        setProperties(props);
        if (props.length > 0) {
          const def = props.find((p: Property & { isDefault?: boolean }) => p.isDefault) ?? props[0];
          setSelectedPropertyId(def.id);
        }
      });
  }, [externalPropertyId]);

  useEffect(() => {
    if (!selectedPropertyId) { setLocations([]); return; }
    setLoading(true);
    fetch(`/api/properties/${selectedPropertyId}/locations`)
      .then((r) => r.json())
      .then((d) => setLocations(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, [selectedPropertyId]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !selectedPropertyId) return;
    setError("");
    setAdding(true);
    try {
      const res = await fetch(`/api/properties/${selectedPropertyId}/locations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (res.status === 409) { setError(t("errorAlreadyExists")); return; }
      if (!res.ok) { setError(data.error ?? tCommon("addFailed")); return; }
      setLocations((prev) =>
        [...prev, data].sort((a, b) => a.name.localeCompare(b.name))
      );
      setNewName("");
    } catch {
      setError(t("errorAddFailed"));
    } finally {
      setAdding(false);
    }
  }

  function startEdit(loc: Location) {
    setEditingId(loc.id);
    setEditValue(loc.name);
    setEditError("");
    setTimeout(() => editInputRef.current?.select(), 0);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditValue("");
    setEditError("");
  }

  async function saveEdit(id: string) {
    const name = editValue.trim();
    if (!name) { setEditError(t("errorNameRequired")); return; }
    setSavingId(id);
    setEditError("");
    try {
      const res = await fetch(`/api/properties/${selectedPropertyId}/locations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setEditError(data.error ?? tCommon("saveFailed")); return; }
      setLocations((prev) => prev.map((l) => l.id === id ? { ...l, name: data.name } : l));
      setEditingId(null);
    } catch {
      setEditError(t("errorNetwork"));
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await fetch(`/api/properties/${selectedPropertyId}/locations/${id}`, { method: "DELETE" });
      setLocations((prev) => prev.filter((l) => l.id !== id));
    } finally {
      setDeletingId(null);
    }
  }

  if (!externalPropertyId && properties.length === 0) {
    return (
      <div className="text-center py-8 space-y-2">
        <Building2 className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto" />
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("noPropertiesYet")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Property selector — only shown when not driven by an external propertyId */}
      {!externalPropertyId && properties.length > 1 && (
        <Select value={selectedPropertyId} onValueChange={setSelectedPropertyId}>
          <SelectTrigger className="h-9 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {properties.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {loading ? (
        <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
      ) : (
        <div className="space-y-1.5">
          {locations.length === 0 && (
            <div className="text-center py-4 space-y-1">
              <MapPin className="w-6 h-6 text-gray-300 dark:text-gray-600 mx-auto" />
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("noLocationsForProperty")}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">{t("noLocationsHint")}</p>
            </div>
          )}
          {locations.map((loc) => (
            <div key={loc.id} className="rounded-lg bg-gray-50 dark:bg-gray-900 group">
              {editingId === loc.id ? (
                <div className="px-3 py-2 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                    <input
                      ref={editInputRef}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") saveEdit(loc.id); else if (e.key === "Escape") cancelEdit(); }}
                      className="flex-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                      maxLength={100}
                      autoFocus
                    />
                    <button onClick={() => saveEdit(loc.id)} disabled={savingId === loc.id} className="text-blue-600 hover:text-blue-700 p-1 rounded disabled:opacity-50">
                      {savingId === loc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={cancelEdit} className="text-gray-400 hover:text-gray-600 p-1 rounded">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {editError && <p className="text-xs text-red-500 ps-6">{editError}</p>}
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-2">
                  <MapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                  <span className="text-sm text-gray-800 dark:text-gray-200 flex-1">{loc.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => startEdit(loc)}
                      className="text-gray-400 hover:text-blue-500 p-1 rounded"
                      aria-label={tCommon("editNamed", { name: loc.name })}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(loc.id)}
                      disabled={deletingId === loc.id}
                      className="text-gray-400 hover:text-red-500 p-1 rounded disabled:opacity-50"
                      aria-label={t("removeLocation", { name: loc.name })}
                    >
                      {deletingId === loc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add new */}
      <form onSubmit={handleAdd} className="flex gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t("addPlaceholder")}
          maxLength={100}
          className="h-9 text-sm"
        />
        <Button type="submit" size="sm" disabled={adding || !newName.trim()} className="flex-shrink-0">
          {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
        </Button>
      </form>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
