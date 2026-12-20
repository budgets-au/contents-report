"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Badge counts for the navigation (items the user can see, photos waiting on
// the worklist). Refetched on every page change and whenever something on the
// page calls refreshNavCounts() — e.g. deleting worklist photos in place.
// Concurrent callers share one request.

export type NavCounts = { items: number; worklist: number };

const EVENT = "nav-counts:refresh";
let inflight: Promise<NavCounts | null> | null = null;

function load(): Promise<NavCounts | null> {
  inflight ??= fetch("/api/nav-counts", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<NavCounts>) : null))
    .catch(() => null)
    .finally(() => { setTimeout(() => { inflight = null; }, 0); });
  return inflight;
}

/** Ask every mounted navigation to refetch its counts. */
export function refreshNavCounts() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function useNavCounts(): NavCounts | null {
  const pathname = usePathname();
  const [counts, setCounts] = useState<NavCounts | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = () => load().then((c) => { if (!cancelled && c) setCounts(c); });
    run();
    window.addEventListener(EVENT, run);
    return () => { cancelled = true; window.removeEventListener(EVENT, run); };
  }, [pathname]);

  return counts;
}
