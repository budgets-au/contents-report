"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Languages, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthShell } from "@/components/auth/auth-shell";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

export function SetupForm() {
  const t = useTranslations("setup");
  const tCommon = useTranslations("common");
  const tAdmin = useTranslations("admin");
  const tAuth = useTranslations("auth");
  const router = useRouter();
  const locale = useLocale();
  const [language, setLanguage] = useState(locale);
  // The workspace name becomes a file name (a–z, 0–9), so the default stays "Home".
  const [inventoryName, setInventoryName] = useState("Home");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function changeLanguage(code: string) {
    setLanguage(code);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `locale=${encodeURIComponent(code)}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`;
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inventoryName, name, username, password, language }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 409) { window.location.href = "/login"; return; }
      setError({ message: data.error ?? t("failed"), field: data.field });
      setBusy(false);
      return;
    }
    const result = await signIn("credentials", { username, password, redirect: false });
    window.location.href = result?.ok ? "/onboarding" : "/login";
  }

  const fieldError = (f: string) =>
    error?.field === f ? <p className="text-xs text-red-600 dark:text-red-400">{error.message}</p> : null;

  return (
    <AuthShell>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <Label htmlFor="setup-language" className="flex items-center gap-1.5">
            <Languages className="w-4 h-4" /> {tCommon("language")}
          </Label>
          <select
            id="setup-language"
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.flag} {l.name}</option>
            ))}
          </select>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t("title")}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t("intro")}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="inventoryName">{t("workspaceName")}</Label>
            <Input id="inventoryName" value={inventoryName} onChange={(e) => setInventoryName(e.target.value)} placeholder="Home" maxLength={60} />
            <p className="text-xs text-gray-400 dark:text-gray-500">{t("workspaceHint")}</p>
            {fieldError("inventoryName")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name">{t("yourName")}</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="username">{t("adminUsername")}</Label>
            <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" autoCapitalize="none" />
            {fieldError("username")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">{t("adminPassword")}</Label>
            <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
            <p className="text-xs text-gray-400 dark:text-gray-500">{tAuth("passwordHint")}</p>
            {fieldError("password")}
          </div>

          {error && !error.field && (
            <div className="p-3 rounded-lg border text-sm bg-red-50 border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400">
              {error.message}
            </div>
          )}

          <Button type="submit" disabled={busy || !username || !password} className="w-full mt-2">
            {busy ? <><Loader2 className="w-4 h-4 me-2 animate-spin" /> {t("creating")}</> : tAdmin("workspacePanel.create")}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
