export const SUPPORTED_LANGUAGES = [
  { code: "en",    name: "English",              flag: "🇬🇧" },
  { code: "zh",    name: "中文（简体）",          flag: "🇨🇳" },
  { code: "es",    name: "Español",              flag: "🇪🇸" },
  { code: "ar",    name: "العربية",              flag: "🇸🇦" },
  { code: "hi",    name: "हिन्दी",              flag: "🇮🇳" },
  { code: "fr",    name: "Français",             flag: "🇫🇷" },
  { code: "pt-BR", name: "Português (Brasil)",   flag: "🇧🇷" },
  { code: "ja",    name: "日本語",               flag: "🇯🇵" },
] as const;

export type SupportedLocale = typeof SUPPORTED_LANGUAGES[number]["code"];

export const SUPPORTED_LOCALE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export function isValidLocale(code: string): code is SupportedLocale {
  return SUPPORTED_LOCALE_CODES.includes(code as SupportedLocale);
}

/**
 * Pick a supported locale from an Accept-Language header ("fr-CA,fr;q=0.9,en;q=0.8").
 * Exact matches win ("pt-BR"); otherwise the base language ("pt-PT" → pt-BR,
 * "zh-TW" → zh). Entries are tried in q-value order.
 */
export function negotiateLocale(header: string | null | undefined): SupportedLocale | null {
  if (!header) return null;
  const wanted = header
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const quality = q ? Number(q.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), quality: Number.isFinite(quality) ? quality : 0, i };
    })
    .filter((w) => w.tag && w.tag !== "*" && w.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.i - b.i);
  for (const { tag } of wanted) {
    const exact = SUPPORTED_LOCALE_CODES.find((c) => c.toLowerCase() === tag);
    if (exact) return exact;
    const base = tag.split("-")[0];
    const byBase = SUPPORTED_LOCALE_CODES.find((c) => c.toLowerCase().split("-")[0] === base);
    if (byBase) return byBase;
  }
  return null;
}

/** Languages written right to left: the page gets dir="rtl" and logical (start/end) layout mirrors. */
export function isRtlLocale(locale: string): boolean {
  return locale === "ar";
}
