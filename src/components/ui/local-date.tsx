"use client";

// Renders a date/time in the viewer's own timezone and locale.
// Use this instead of formatDate/formatDateTime in server components: the server
// (the container) runs in UTC, so anything formatted there shows UTC times.
// Formatting happens in the browser after mount — the server render is just a
// <time> placeholder — otherwise hydration would keep the server's UTC text.

import { useEffect, useState } from "react";

interface LocalDateProps {
  date: Date | string;
  showTime?: boolean;
  locale?: string;
  options?: Intl.DateTimeFormatOptions;
}

export function LocalDate({ date, showTime = false, locale, options }: LocalDateProps) {
  const d = typeof date === "string" ? new Date(date) : date;
  const iso = Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  const [formatted, setFormatted] = useState<string | null>(null);
  const optionsKey = JSON.stringify(options ?? null);
  useEffect(() => {
    if (!iso) return;
    const resolvedOptions: Intl.DateTimeFormatOptions = options ?? (showTime
      ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
      : { day: "2-digit", month: "short", year: "numeric" });
    setFormatted(new Date(iso).toLocaleString(locale, resolvedOptions));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso, showTime, locale, optionsKey]);
  return <time dateTime={iso}>{formatted ?? "\u00a0"}</time>;
}
