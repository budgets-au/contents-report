"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Trash2, Loader2, Check, X } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { tagColor, setTagColor, renameTagColor, deleteTagColor } from "@/lib/tag-colors";

type TagEntry = { tag: string; count: number };

// ── colour helpers ────────────────────────────────────────────────────────────

function hexToHsv(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [h * 360, max ? (d / max) * 100 : 0, max * 100];
}

function hsvToHex(h: number, s: number, v: number): string {
  h /= 360; s /= 100; v /= 100;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const [r, g, b] = ([
    [v, t, p], [q, v, p], [p, v, t],
    [p, q, v], [t, p, v], [v, p, q],
  ] as [number, number, number][])[i % 6];
  return "#" + [r, g, b].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

// ── spectrum popup ────────────────────────────────────────────────────────────

function SpectrumPicker({ hex, onChange, onClose }: {
  hex: string;
  onChange: (hex: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("tagSettings");
  const [init] = useState(() => hexToHsv(hex));
  const [hue, setHue] = useState(init[0]);
  const [sat, setSat] = useState(init[1]);
  const [val, setVal] = useState(init[2]);

  const spectrumRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);

  // Stable refs so drag callbacks always see latest state
  const hueRef2 = useRef(hue);
  const satRef = useRef(sat);
  const valRef = useRef(val);
  hueRef2.current = hue;
  satRef.current = sat;
  valRef.current = val;

  const applySpectrum = useCallback((e: MouseEvent | React.MouseEvent) => {
    if (!spectrumRef.current) return;
    const rect = spectrumRef.current.getBoundingClientRect();
    const newSat = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const newVal = Math.max(0, Math.min(100, (1 - (e.clientY - rect.top) / rect.height) * 100));
    setSat(newSat);
    setVal(newVal);
    satRef.current = newSat;
    valRef.current = newVal;
    onChange(hsvToHex(hueRef2.current, newSat, newVal));
  }, [onChange]);

  const applyHue = useCallback((e: MouseEvent | React.MouseEvent) => {
    if (!hueRef.current) return;
    const rect = hueRef.current.getBoundingClientRect();
    const newHue = Math.max(0, Math.min(360, ((e.clientX - rect.left) / rect.width) * 360));
    setHue(newHue);
    hueRef2.current = newHue;
    onChange(hsvToHex(newHue, satRef.current, valRef.current));
  }, [onChange]);

  function startDrag(e: React.MouseEvent, apply: (ev: MouseEvent | React.MouseEvent) => void) {
    e.preventDefault();
    apply(e);
    const onMove = (ev: MouseEvent) => apply(ev);
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  const currentHex = hsvToHex(hue, sat, val);

  return (
    <>
      {/* Backdrop: blocks interaction with elements behind the picker */}
      <div className="fixed inset-0 z-40" />

      {/* Picker popup */}
      <div
        className="absolute start-0 top-7 z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-3 select-none"
        style={{ width: 216 }}
      >
        {/* Saturation / value square */}
        <div
          ref={spectrumRef}
          className="w-full rounded-lg cursor-crosshair relative mb-3"
          style={{
            height: 140,
            background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hue}, 100%, 50%))`,
          }}
          onMouseDown={(e) => startDrag(e, applySpectrum)}
        >
          <div
            className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${sat}%`, top: `${100 - val}%`, background: currentHex }}
          />
        </div>

        {/* Hue bar */}
        <div
          ref={hueRef}
          className="w-full h-3.5 rounded-full cursor-pointer relative mb-3"
          style={{ background: "linear-gradient(to right, hsl(0,100%,50%), hsl(60,100%,50%), hsl(120,100%,50%), hsl(180,100%,50%), hsl(240,100%,50%), hsl(300,100%,50%), hsl(360,100%,50%))" }}
          onMouseDown={(e) => startDrag(e, applyHue)}
        >
          <div
            className="absolute w-4 h-4 rounded-full border-2 border-white shadow-md pointer-events-none -translate-x-1/2 -translate-y-1/2 top-1/2"
            style={{ left: `${(hue / 360) * 100}%`, background: `hsl(${hue}, 100%, 50%)` }}
          />
        </div>

        {/* Preview + hex + confirm */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex-shrink-0 border border-gray-200 dark:border-gray-600" style={{ background: currentHex }} />
          <span className="text-xs font-mono text-gray-500 dark:text-gray-400 uppercase tracking-wide flex-1">{currentHex}</span>
          <button
            onMouseDown={(e) => { e.preventDefault(); onClose(); }}
            className="w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-700 flex items-center justify-center transition-colors flex-shrink-0"
            title={t("confirmColour")}
          >
            <Check className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </>
  );
}

// ── color dot + popup trigger ─────────────────────────────────────────────────

function ColorDot({ tag, hex, onColorChange }: {
  tag: string;
  hex: string;
  onColorChange: (hex: string) => void;
}) {
  const t = useTranslations("tagSettings");
  const [open, setOpen] = useState(false);

  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        style={{ background: hex }}
        className="w-4 h-4 rounded-full hover:scale-125 transition-transform"
        title={t("changeColour")}
        aria-label={t("changeColourFor", { tag })}
      />
      {open && (
        <SpectrumPicker
          hex={hex}
          onChange={onColorChange}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

// ── main component ────────────────────────────────────────────────────────────

export function TagSettings() {
  const t = useTranslations("tagSettings");
  const tCommon = useTranslations("common");
  const [tags, setTags] = useState<TagEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingTag, setDeletingTag] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [colors, setColors] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/assets/tags?counts=1")
      .then((r) => r.json())
      .then((d) => setTags(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, []);

  function startEdit(tag: string) {
    setEditingTag(tag);
    setEditValue(tag);
    setError("");
  }

  function cancelEdit() {
    setEditingTag(null);
    setEditValue("");
    setError("");
  }

  async function saveEdit(oldTag: string) {
    const newTag = editValue.trim().toLowerCase();
    if (!newTag) { setError(t("errorNameRequired")); return; }
    if (newTag === oldTag) { cancelEdit(); return; }
    if (tags.some((entry) => entry.tag === newTag)) { setError(t("errorAlreadyExists")); return; }

    setSaving(true);
    setError("");
    const res = await fetch(`/api/assets/tags/${encodeURIComponent(oldTag)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTag }),
    });
    setSaving(false);
    if (!res.ok) { setError(t("errorRenameFailed")); return; }
    renameTagColor(oldTag, newTag);
    setTags((prev) => prev.map((item) => item.tag === oldTag ? { ...item, tag: newTag } : item));
    cancelEdit();
  }

  async function handleDelete(tag: string) {
    if (!confirm(t("deleteConfirm", { tag }))) return;
    setDeletingTag(tag);
    const res = await fetch(`/api/assets/tags/${encodeURIComponent(tag)}`, { method: "DELETE" });
    setDeletingTag(null);
    if (!res.ok) return;
    deleteTagColor(tag);
    setTags((prev) => prev.filter((item) => item.tag !== tag));
  }

  function handleColorChange(tag: string, hex: string) {
    setTagColor(tag, hex);
    setColors((prev) => ({ ...prev, [tag]: hex }));
  }

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-gray-400" aria-label={t("loading")} role="status" /></div>;
  if (tags.length === 0) return (
    <p className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">{t("noTags")}</p>
  );

  const sorted = [...tags].sort((a, b) => b.count - a.count);
  const filtered = sorted.filter((item) => item.tag.includes(search.toLowerCase().trim())).slice(0, 10);

  return (
    <div className="space-y-2">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("searchPlaceholder")}
        className="w-full h-8 px-3 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500"
      />
      {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
      <div className="space-y-1.5">
      {filtered.map(({ tag, count }) => {
        const hex = colors[tag] ?? tagColor(tag);
        const isEditing = editingTag === tag;
        const isDeleting = deletingTag === tag;

        return (
          <div key={tag} className="rounded-lg bg-gray-50 dark:bg-gray-900">
            {isEditing ? (
              <div className="flex items-center gap-2 px-3 py-2">
                <ColorDot tag={tag} hex={hex} onColorChange={(h) => handleColorChange(tag, h)} />
                <Input
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") saveEdit(tag); if (e.key === "Escape") cancelEdit(); }}
                  className="h-8 text-sm flex-1"
                  autoFocus
                  maxLength={50}
                />
                <button onClick={() => saveEdit(tag)} disabled={saving} className="text-blue-600 hover:text-blue-700 p-1 rounded disabled:opacity-50">
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                </button>
                <button onClick={cancelEdit} className="text-gray-400 hover:text-gray-600 p-1 rounded">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2">
                <ColorDot tag={tag} hex={hex} onColorChange={(h) => handleColorChange(tag, h)} />
                <Link href={`/assets?tag=${encodeURIComponent(tag)}`} className="flex-1 text-sm font-medium hover:underline" style={{ color: hex }}>{tag}</Link>
                <span className="text-xs text-gray-400 dark:text-gray-500 w-16 text-end">
                  {tCommon("itemCount", { count })}
                </span>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(tag)} className="text-gray-400 hover:text-blue-500 p-1 rounded" aria-label={t("editTag", { tag })}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(tag)} disabled={isDeleting} className="text-gray-400 hover:text-red-500 p-1 rounded disabled:opacity-50" aria-label={t("deleteTag", { tag })}>
                    {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      </div>
      {sorted.length > 10 && !search && (
        <p className="text-xs text-gray-400 dark:text-gray-500 text-center pt-1">
          {t("showingTop", { total: sorted.length })}
        </p>
      )}
      {search && filtered.length === 0 && (
        <p className="text-xs text-gray-400 dark:text-gray-500 text-center pt-1">{t("noMatch")}</p>
      )}
    </div>
  );
}
