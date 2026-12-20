import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const SUPPORTED_CURRENCIES = [
  { code: "AUD", name: "Australian Dollar",  locale: "en-AU" },
  { code: "USD", name: "US Dollar",          locale: "en-US" },
  { code: "GBP", name: "British Pound",      locale: "en-GB" },
  { code: "EUR", name: "Euro",               locale: "en-IE" },
  { code: "CAD", name: "Canadian Dollar",    locale: "en-CA" },
  { code: "NZD", name: "New Zealand Dollar", locale: "en-NZ" },
  { code: "SGD", name: "Singapore Dollar",   locale: "en-SG" },
  { code: "HKD", name: "Hong Kong Dollar",   locale: "en-HK" },
  { code: "CNY", name: "Chinese Yuan",       locale: "zh-CN" },
  { code: "JPY", name: "Japanese Yen",       locale: "ja-JP" },
  { code: "INR", name: "Indian Rupee",       locale: "en-IN" },
  { code: "CHF", name: "Swiss Franc",        locale: "fr-CH" },
  { code: "MXN", name: "Mexican Peso",       locale: "es-MX" },
  { code: "BRL", name: "Brazilian Real",     locale: "pt-BR" },
  { code: "AED", name: "UAE Dirham",         locale: "ar-AE" },
  { code: "SAR", name: "Saudi Riyal",        locale: "ar-SA" },
] as const;

export const CURRENCY_LOCALE_MAP: Record<string, string> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c.locale])
);

export const CURRENCY_MARKET: Record<string, string> = {
  AUD: "Australian", USD: "US",        GBP: "UK",        EUR: "European",
  CAD: "Canadian",   NZD: "New Zealand", SGD: "Singapore", HKD: "Hong Kong",
  CNY: "Chinese",    JPY: "Japanese",  INR: "Indian",    CHF: "Swiss",
  MXN: "Mexican",    BRL: "Brazilian", AED: "UAE",       SAR: "Saudi",
};

export function formatCurrency(
  value: number | string | null | undefined,
  currency = "AUD",
  locale?: string,
): string {
  if (value === null || value === undefined) return "—";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "—";
  const resolvedLocale = locale ?? CURRENCY_LOCALE_MAP[currency] ?? "en-AU";
  return new Intl.NumberFormat(resolvedLocale, {
    style: "currency",
    currency,
  }).format(num);
}

export function formatDate(date: Date | string | null | undefined, locale?: string): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale ?? "en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatDateTime(date: Date | string | null | undefined, locale?: string): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale ?? "en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}


export const ASSET_CONDITIONS = [
  { value: "NEW", label: "New" },
  { value: "EXCELLENT", label: "Excellent" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
] as const;

/**
 * Convert a full-size image URL to its thumbnail URL.
 * e.g. /uploads/images/abc123.jpg → /uploads/images/abc123_thumb.jpg
 */
export function getThumbUrl(url: string): string {
  const dot = url.lastIndexOf(".");
  if (dot === -1) return url;
  return url.slice(0, dot) + "_thumb" + url.slice(dot);
}

export const CATEGORY_ICONS: Record<string, string> = {
  Electronics: "📱",
  Appliances: "🏠",
  Furniture: "🛋️",
  Clothing: "👕",
  Jewellery: "💍",
  Tools: "🔧",
  "Sports & Outdoors": "⚽",
  Collectibles: "🎨",
  Documents: "📄",
  Other: "📦",
};
