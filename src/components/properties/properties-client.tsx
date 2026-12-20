"use client";

import { useState, useEffect } from "react";
import { Building2, Star, Trash2, Plus, Loader2, ExternalLink, Pencil, Check, X, MapPin, ChevronDown, ChevronRight, Share2 } from "lucide-react";
import { LocationEditor } from "@/components/settings/location-editor";
import { PropertyShareManager } from "@/components/properties/property-share-manager";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocale, useTranslations } from "next-intl";
import { PROPERTY_TYPES, presetRooms, type PropertyType } from "@/lib/property-types";

interface Property {
  id: string;
  name: string;
  address: string | null;
  type?: string | null;
  isDefault: boolean;
  _count: { assets: number };
}

const selectCls = "w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500";

interface Template {
  id: string;
  name: string;
  description: string | null;
}

export function PropertiesClient({ initialProperties }: { initialProperties: Property[] }) {
  const t = useTranslations("properties");
  const tFields = useTranslations("fields");
  const tCommon = useTranslations("common");
  const tTypes = useTranslations("onboarding.property");
  const locale = useLocale();
  const typeLabel = (type: string | null | undefined) =>
    type && (PROPERTY_TYPES as readonly string[]).includes(type) ? tTypes(`types.${type}`) : null;
  const [properties, setProperties] = useState(initialProperties);
  const [newType, setNewType] = useState<PropertyType | "">("");
  const [editType, setEditType] = useState<PropertyType | "">("");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newTemplateId, setNewTemplateId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [expandedLocationsId, setExpandedLocationsId] = useState<string | null>(
    initialProperties.find((p) => p.isDefault)?.id ?? initialProperties[0]?.id ?? null
  );
  const [expandedSharesId, setExpandedSharesId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/location-templates")
      .then((r) => r.json())
      .then((d) => setTemplates(Array.isArray(d) ? d : []));
  }, []);

  function startEdit(p: Property) {
    setEditingId(p.id);
    setEditName(p.name);
    setEditAddress(p.address ?? "");
    setEditType((p.type as PropertyType) ?? "");
    setEditError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError("");
  }

  async function saveEdit(id: string) {
    if (!editName.trim()) return;
    setEditSaving(true);
    setEditError("");
    const res = await fetch(`/api/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName.trim(), address: editAddress.trim() || null, type: editType || null }),
    });
    const data = await res.json();
    if (!res.ok) { setEditError(data.error ?? t("saveFailed")); setEditSaving(false); return; }
    setProperties(prev => prev.map(p => p.id === id ? { ...p, name: data.name, address: data.address, type: data.type } : p));
    setEditingId(null);
    setEditSaving(false);
  }

  async function addProperty() {
    if (!newName.trim()) return;
    setSaving(true);
    setError("");
    const res = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName.trim(),
        address: newAddress.trim() || null,
        templateId: newTemplateId || undefined,
        type: newType || null,
        // Preset rooms for the type (in the UI language), unless a template supplies rooms.
        locations: newTemplateId ? undefined : presetRooms(newType || null, locale),
      }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? t("addFailed")); setSaving(false); return; }
    setProperties(prev => [...prev, { ...data, _count: { assets: 0 } }]);
    setNewName(""); setNewAddress(""); setNewTemplateId(""); setNewType(""); setShowAdd(false); setSaving(false);
  }

  async function setDefault(id: string) {
    await fetch(`/api/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    setProperties(prev => prev.map(p => ({ ...p, isDefault: p.id === id })));
  }

  async function deleteProperty(id: string) {
    setDeletingId(id);
    const res = await fetch(`/api/properties/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) { alert(data.error ?? t("deleteFailed")); setDeletingId(null); return; }
    setProperties(prev => prev.filter(p => p.id !== id));
    setDeletingId(null);
  }

  return (
    <div className="space-y-4">
      {properties.length === 0 && (
        <p className="text-gray-500 dark:text-gray-300 text-sm text-center py-8">{t("noProperties")}</p>
      )}
      {properties.map(p => (
        <Card key={p.id} className={p.isDefault ? "border-blue-500 dark:border-blue-500" : ""}>
          <CardContent className={`p-4 relative ${p.isDefault ? "bg-blue-50 dark:bg-blue-950/30 rounded-xl" : ""}`}>
            {editingId === p.id ? (
              <div className="space-y-3">
                {editError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{editError}</p>}
                <div className="space-y-1.5">
                  <Label>{t("nameLabel")}</Label>
                  <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-11" autoFocus />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("addressLabel")}</Label>
                  <Input value={editAddress} onChange={e => setEditAddress(e.target.value)} placeholder={t("addressPlaceholder")} className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`edit-type-${p.id}`}>{tTypes("typeLabel")}</Label>
                  <select id={`edit-type-${p.id}`} value={editType} onChange={(e) => setEditType(e.target.value as PropertyType | "")} className={selectCls}>
                    <option value="">—</option>
                    {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{tTypes(`types.${type}`)}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => saveEdit(p.id)} disabled={editSaving || !editName.trim()} size="sm">
                    {editSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin me-1" /> : <Check className="w-3.5 h-3.5 me-1" />}
                    {tCommon("save")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={cancelEdit} disabled={editSaving}>
                    <X className="w-3.5 h-3.5 me-1" />{tCommon("cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <div className="absolute top-2 end-2 flex items-center gap-0.5">
                  <button onClick={() => startEdit(p)} className="text-gray-400 hover:text-blue-500 p-1 rounded" aria-label={tCommon("editNamed", { name: p.name })} title={tCommon("editNamed", { name: p.name })}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteProperty(p.id)}
                    disabled={deletingId === p.id || p._count.assets > 0 || properties.length <= 1}
                    className="text-gray-400 hover:text-red-500 p-1 rounded disabled:opacity-50"
                    title={properties.length <= 1 ? t("cannotDeleteLast") : p._count.assets > 0 ? t("removeAssetsFirst") : tCommon("delete")}
                    aria-label={tCommon("deleteNamed", { name: p.name })}
                  >
                    {deletingId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${p.isDefault ? "bg-blue-600" : "bg-blue-100"}`}>
                  <Building2 className={`w-5 h-5 ${p.isDefault ? "text-white" : "text-blue-600"}`} />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-gray-900 dark:text-white">{p.name}</p>
                    {p.isDefault && <Badge variant="secondary">{t("badgeDefault")}</Badge>}
                    {typeLabel(p.type) && <Badge variant="outline">{typeLabel(p.type)}</Badge>}
                  </div>
                  {p.address && <p className="text-sm text-gray-500 dark:text-gray-300">{p.address}</p>}
                  <Link href={`/assets?property=${p.id}`} className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 w-fit">
                    {tCommon("itemCount", { count: p._count.assets })}
                    {p._count.assets > 0 && <ExternalLink className="w-3 h-3" />}
                  </Link>
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    {!p.isDefault && (
                      <Button variant="outline" size="sm" onClick={() => setDefault(p.id)}>
                        <Star className="w-3.5 h-3.5 me-1" /> {t("btnSetDefault")}
                      </Button>
                    )}
                    <button
                      onClick={() => setExpandedLocationsId(expandedLocationsId === p.id ? null : p.id)}
                      className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 px-2 py-1.5 rounded-md border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <MapPin className="w-3 h-3" />
                      {tFields("rooms")}
                      {expandedLocationsId === p.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3 rtl:rotate-180" />}
                    </button>
                    <button
                      onClick={() => setExpandedSharesId(expandedSharesId === p.id ? null : p.id)}
                      className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 px-2 py-1.5 rounded-md border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <Share2 className="w-3 h-3" />
                      Share
                      {expandedSharesId === p.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3 rtl:rotate-180" />}
                    </button>
                  </div>
                  {expandedLocationsId === p.id && (
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
                      <LocationEditor propertyId={p.id} />
                    </div>
                  )}
                  {expandedSharesId === p.id && (
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
                      <PropertyShareManager propertyId={p.id} />
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {showAdd ? (
        <Card>
          <CardContent className="p-4 space-y-3">
            <h3 className="font-medium text-gray-900 dark:text-white">{t("addBtn")}</h3>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <div className="space-y-1.5">
              <Label>{t("nameLabel")}</Label>
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder={t("namePlaceholder")} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("addressLabel")}</Label>
              <Input value={newAddress} onChange={e => setNewAddress(e.target.value)} placeholder={t("addressPlaceholder")} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-property-type">{tTypes("typeLabel")}</Label>
              <select id="new-property-type" value={newType} onChange={(e) => setNewType(e.target.value as PropertyType | "")} className={selectCls}>
                <option value="">—</option>
                {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{tTypes(`types.${type}`)}</option>)}
              </select>
              {newType && newType !== "other" && !newTemplateId && (
                <p className="text-xs text-gray-400 dark:text-gray-500">{presetRooms(newType, locale).join(", ")}</p>
              )}
            </div>
            {templates.length > 0 && (
              <div className="space-y-1.5">
                <Label>{t("templateLabel")}</Label>
                <Select value={newTemplateId || "__none__"} onValueChange={(v) => setNewTemplateId(v === "__none__" ? "" : v)}>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder={t("templateNonePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t("templateNone")}</SelectItem>
                    {templates.map((tmpl) => (
                      <SelectItem key={tmpl.id} value={tmpl.id}>{tmpl.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-400 dark:text-gray-500">{t("templateHint")}</p>
              </div>
            )}
            <div className="flex gap-2">
              <Button onClick={addProperty} disabled={saving || !newName.trim()} className="flex-1">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t("addBtn")}
              </Button>
              <Button variant="outline" onClick={() => { setShowAdd(false); setError(""); }}>{tCommon("cancel")}</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Button onClick={() => setShowAdd(true)} variant="outline" className="w-full">
          <Plus className="w-4 h-4 me-2" /> {t("addBtn")}
        </Button>
      )}
    </div>
  );
}
