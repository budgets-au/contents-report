"use client";

import { useState, useEffect } from "react";
import { Loader2, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

interface Share {
  id: string;
  userId: string;
  username: string;
  name: string | null;
  role: "VIEW" | "EDIT";
}

interface Account {
  id: string;
  username: string;
  name: string | null;
}

// Owner-only: manage who a property is shared with (view/edit).
export function PropertyShareManager({ propertyId }: { propertyId: string }) {
  const t = useTranslations("properties.sharing");
  const [shares, setShares] = useState<Share[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<"VIEW" | "EDIT">("VIEW");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadShares() {
    const res = await fetch(`/api/properties/${propertyId}/shares`);
    const data = res.ok ? await res.json() : [];
    setShares(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    Promise.all([
      loadShares(),
      fetch("/api/users").then((r) => (r.ok ? r.json() : [])).then((d) => setAccounts(Array.isArray(d) ? d : [])),
    ]).finally(() => setLoading(false));
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [propertyId]);

  // Accounts not already shared with (upsert still allows re-share, but keep the list tidy).
  const sharedIds = new Set(shares.map((s) => s.userId));
  const available = accounts.filter((a) => !sharedIds.has(a.id));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    setError("");
    const res = await fetch(`/api/properties/${propertyId}/shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (res.ok) {
      setUserId("");
      await loadShares();
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? t("failed"));
    }
    setSaving(false);
  }

  async function remove(uid: string) {
    await fetch(`/api/properties/${propertyId}/shares?userId=${encodeURIComponent(uid)}`, { method: "DELETE" });
    setShares((prev) => prev.filter((s) => s.userId !== uid));
  }

  const label = (a: { username: string; name: string | null }) => (a.name ? `${a.name} (${a.username})` : a.username);

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {t.rich("help", { strong: (c) => <strong>{c}</strong> })}
      </p>

      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
      ) : shares.length > 0 ? (
        <ul className="space-y-1.5">
          {shares.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-sm">
              <span className="flex-1 min-w-0 truncate text-gray-700 dark:text-gray-300">{label(s)}</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${s.role === "EDIT" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}>
                {s.role === "EDIT" ? t("roleEdit") : t("roleView")}
              </span>
              <button onClick={() => remove(s.userId)} className="text-gray-400 hover:text-red-500 p-1" aria-label={t("remove", { name: label(s) })} title={t("remove", { name: label(s) })}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-gray-400 dark:text-gray-500">{t("none")}</p>
      )}

      {!loading && (available.length > 0 ? (
        <form onSubmit={add} className="flex flex-wrap items-center gap-2">
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            required
            className="h-9 flex-1 min-w-[160px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-sm"
          >
            <option value="">{t("selectAccount")}</option>
            {available.map((a) => (
              <option key={a.id} value={a.id}>{label(a)}</option>
            ))}
          </select>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "VIEW" | "EDIT")}
            className="h-9 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-sm"
          >
            <option value="VIEW">{t("roleView")}</option>
            <option value="EDIT">{t("roleEdit")}</option>
          </select>
          <Button type="submit" size="sm" disabled={saving || !userId}>
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><UserPlus className="w-3.5 h-3.5 me-1" /> {t("share")}</>}
          </Button>
        </form>
      ) : (
        <p className="text-xs text-gray-400 dark:text-gray-500">{t("noAccounts")}</p>
      ))}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
