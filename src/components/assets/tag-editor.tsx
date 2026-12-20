"use client";

import { useState, useRef, KeyboardEvent, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, Plus } from "lucide-react";
import Link from "next/link";
import { tagColor } from "@/lib/tag-colors";
import { useTranslations } from "next-intl";

interface TagEditorProps {
  assetId?: string;          // omit on create — tags managed locally only
  initialTags: string[];
  onChange?: (tags: string[]) => void; // called instead of API save when no assetId
}

export function TagEditor({ assetId, initialTags, onChange }: TagEditorProps) {
  const router = useRouter();
  const t = useTranslations('assets');
  const tCommon = useTranslations('common');
  const [tags, setTags] = useState<string[]>(initialTags);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [loadedTags, setLoadedTags] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = allTags.filter(
    (t) => !tags.includes(t) && (input.length === 0 || t.includes(input.toLowerCase()))
  );

  useEffect(() => {
    if (adding && !loadedTags) {
      fetch("/api/assets/tags")
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) setAllTags(d); setLoadedTags(true); })
        .catch(() => setLoadedTags(true));
    }
  }, [adding, loadedTags]);

  useEffect(() => { setActiveIndex(-1); }, [input]);

  async function save(next: string[]) {
    if (!assetId) {
      onChange?.(next);
      return;
    }
    setSaving(true);
    await fetch(`/api/assets/${assetId}/tags`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags: next }),
    });
    setSaving(false);
    router.refresh();
  }

  function addTag(val: string) {
    const clean = val.trim().toLowerCase();
    if (!clean || tags.includes(clean) || tags.length >= 20) return;
    const next = [...tags, clean];
    setTags(next);
    setInput("");
    setActiveIndex(-1);
    if (!allTags.includes(clean)) setAllTags((prev) => [...prev, clean].sort());
    save(next);
  }

  function commitInput() {
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      addTag(suggestions[activeIndex]);
    } else {
      addTag(input);
    }
    setAdding(false);
  }

  function removeTag(tag: string) {
    const next = tags.filter((t) => t !== tag);
    setTags(next);
    save(next);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commitInput();
    } else if (e.key === "Escape") {
      setInput("");
      setAdding(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 min-h-[28px]">
        {tags.map((tag) => {
          const hex = tagColor(tag);
          return (
            <Link
              key={tag}
              href={`/assets?tag=${encodeURIComponent(tag)}`}
              className="inline-flex items-center gap-1 text-xs font-medium transition-opacity hover:opacity-70 group"
              style={{ color: hex }}
              suppressHydrationWarning
            >
              {tag}
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeTag(tag); }}
                disabled={saving}
                className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity ms-0.5"
                aria-label={t('tags.removeTag', { tag })}
              >
                <X className="w-3 h-3" />
              </button>
            </Link>
          );
        })}

        {adding ? (
          <div className="relative">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={() => { setTimeout(() => { commitInput(); setAdding(false); }, 150); }}
              maxLength={50}
              placeholder={t('tags.searchPlaceholder')}
              autoFocus
              className="px-2.5 py-1 text-xs border border-blue-300 dark:border-blue-600 rounded-full bg-white dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-400 w-36"
            />
            {suggestions.length > 0 && (
              <div className="absolute bottom-full start-0 mb-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden z-50">
                {suggestions.slice(0, 8).map((s, i) => {
                  const hex = tagColor(s);
                  return (
                    <button
                      key={s}
                      onMouseDown={(e) => { e.preventDefault(); addTag(s); setAdding(false); }}
                      className={`w-full text-start px-3 py-2 text-xs flex items-center gap-2 transition-colors ${i === activeIndex ? "bg-gray-100 dark:bg-gray-700" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"}`}
                    >
                      <span className="font-medium" style={{ color: hex }} suppressHydrationWarning>{s}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          tags.length < 20 && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors border border-dashed border-gray-300 dark:border-gray-600"
            >
              <Plus className="w-3 h-3" /> {t('tags.addTag')}
            </button>
          )
        )}
      </div>
      {saving && <p className="text-xs text-gray-400 mt-1">{tCommon('loading')}</p>}
    </div>
  );
}
