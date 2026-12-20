"use client";

import { useState } from "react";
import { KeyRound, Loader2, Check, AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type AnthropicKeyStatus = {
  configured: boolean;
  source: "settings" | "env" | null;
  last4: string | null;
  undecryptable: boolean;
};

// Admin-only. The key is write-only: the server never sends it back, only
// whether one is set, where it comes from, and its last 4 characters.
export function AnthropicKeyCard({ initial }: { initial: AnthropicKeyStatus }) {
  const t = useTranslations("admin.aiKey");
  const tCommon = useTranslations("common");
  const [status, setStatus] = useState<AnthropicKeyStatus>(initial);
  const [editing, setEditing] = useState(!initial.configured);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function send(anthropicApiKey: string | null, kind: "save" | "remove") {
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anthropicApiKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? tCommon("saveFailed"));
      setStatus(data.anthropicKey as AnthropicKeyStatus);
      setValue("");
      setEditing(!(data.anthropicKey as AnthropicKeyStatus).configured);
      setNotice(data.warning ?? (kind === "save" ? t("saved") : t("removed")));
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("saveFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm p-4 space-y-3">
      <div className="flex items-start gap-3">
        <KeyRound className="w-5 h-5 text-gray-400 dark:text-gray-500 mt-0.5 shrink-0" />
        <div className="space-y-0.5">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">{t("title")}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("description")}</p>
        </div>
      </div>

      <div className="text-sm">
        {status.configured ? (
          <p className="text-gray-700 dark:text-gray-300">
            <span className="inline-block rounded-md px-2 py-0.5 text-xs font-medium bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400 me-2">{t("configured")}</span>
            {t.rich("endingIn", { last4: status.last4 ?? "", mono: (c) => <span className="font-mono">{c}</span> })}
            {status.source === "env" && <span className="text-gray-500 dark:text-gray-400"> {t("fromEnv", { envVar: "ANTHROPIC_API_KEY" })}</span>}
          </p>
        ) : (
          <p className="text-gray-700 dark:text-gray-300">
            <span className="inline-block rounded-md px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 me-2">{tCommon("notSet")}</span>
            {t("disabled")}
          </p>
        )}
        {status.undecryptable && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {t("undecryptable", { secret: "AUTH_SECRET" })}
          </p>
        )}
      </div>

      {editing ? (
        <form
          className="space-y-2"
          onSubmit={(e) => { e.preventDefault(); if (value.trim()) send(value.trim(), "save"); }}
        >
          <Label htmlFor="anthropicApiKey">{status.configured ? t("replaceKey") : t("apiKey")}</Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              id="anthropicApiKey"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-…"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="font-mono"
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={!value.trim() || busy !== null} className="w-full sm:w-auto">
                {busy === "save" ? <><Loader2 className="w-4 h-4 animate-spin me-1" /> {t("verifying")}</> : t("saveKey")}
              </Button>
              {status.configured && (
                <Button type="button" variant="outline" onClick={() => { setEditing(false); setValue(""); setError(""); }}>
                  {tCommon("cancel")}
                </Button>
              )}
            </div>
          </div>
        </form>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setEditing(true); setNotice(""); }}>{t("replaceKey")}</Button>
          {status.source === "settings" && (
            <Button
              variant="ghost"
              className="text-red-600 dark:text-red-400"
              disabled={busy !== null}
              onClick={() => { if (confirm(t("removeConfirm", { envVar: "ANTHROPIC_API_KEY" }))) send(null, "remove"); }}
            >
              {busy === "remove" ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("remove")}
            </Button>
          )}
        </div>
      )}

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      {notice && !error && (
        <p className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400"><Check className="w-3.5 h-3.5" />{notice}</p>
      )}
    </div>
  );
}
