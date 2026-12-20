"use client";

import { useState, useEffect } from "react";
import { CheckCircle, XCircle, AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

// /api/status reports fixed English names and messages; map the known ones to
// message keys and show anything unexpected as-is.
const NAME_KEYS: Record<string, "database" | "anthropic" | "storage"> = {
  "Database": "database",
  "Anthropic AI": "anthropic",
  "File Storage": "storage",
};
const MESSAGE_KEYS: Record<string, "connected" | "connectionFailed" | "noKey" | "invalidKey" | "writable" | "notWritable"> = {
  "Connected": "connected",
  "Connection failed": "connectionFailed",
  "No API key — add one in Admin → AI Models": "noKey",
  "Invalid API key": "invalidKey",
  "Writable (local volume)": "writable",
  "uploads directory not writable": "notWritable",
};

type CheckStatus = "ok" | "error" | "unconfigured";
type Check = { name: string; status: CheckStatus; message: string };

function StatusBadge({ status, message }: { status: CheckStatus | "loading"; message: string }) {
  const t = useTranslations("admin.api");
  const tCommon = useTranslations("common");
  if (status === "loading") {
    return <span className="flex items-center gap-1.5 text-gray-400 text-sm"><Loader2 className="w-4 h-4 animate-spin" /> {tCommon("checking")}</span>;
  }
  const key = MESSAGE_KEYS[message];
  const text = key ? t(`messages.${key}`) : message;
  if (status === "ok") {
    return <span className="flex items-center gap-1.5 text-green-600 dark:text-green-400 text-sm font-medium"><CheckCircle className="w-4 h-4" /> {text}</span>;
  }
  if (status === "unconfigured") {
    return <span className="flex items-center gap-1.5 text-gray-400 dark:text-gray-500 text-sm"><AlertCircle className="w-4 h-4" /> {text}</span>;
  }
  return <span className="flex items-center gap-1.5 text-red-600 dark:text-red-400 text-sm font-medium"><XCircle className="w-4 h-4" /> {text}</span>;
}

export function ApiStatusTab() {
  const t = useTranslations("admin.api");
  const tCommon = useTranslations("common");
  const [checks, setChecks] = useState<Check[]>([]);
  const [loading, setLoading] = useState(true);

  async function runCheck() {
    setLoading(true);
    try {
      const res = await fetch("/api/status");
      if (res.ok) setChecks(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { runCheck(); }, []);


  return (
    <div className="space-y-1">
      {loading && checks.length === 0 ? (
        <div className="flex items-center gap-2 py-6 justify-center text-gray-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">{t("checkingIntegrations")}</span>
        </div>
      ) : (
        checks.map((c) => {
          const nameKey = NAME_KEYS[c.name];
          return (
          <div key={c.name} className="flex items-center justify-between py-3 border-b border-gray-100 dark:border-gray-800 last:border-0">
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{nameKey ? t(`names.${nameKey}`) : c.name}</p>
              {nameKey && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t(`descriptions.${nameKey}`)}</p>
              )}
            </div>
            <StatusBadge status={c.status} message={c.message} />
          </div>
          );
        })
      )}

      <div className="flex justify-end pt-3">
        <Button variant="outline" size="sm" onClick={runCheck} disabled={loading} className="flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? tCommon("checking") : t("recheck")}
        </Button>
      </div>
    </div>
  );
}
