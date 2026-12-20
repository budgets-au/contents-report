"use client";

import { useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { passwordProblem } from "@/lib/password-validation";

export function ChangePasswordForm({ username }: { username: string }) {
  const t = useTranslations("auth");
  const tSettings = useTranslations("settings");
  const tCommon = useTranslations("common");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const problem = passwordProblem(password, { username });
    if (problem) { setError(t(`passwordRules.${problem}`)); return; }
    setSaving(true);
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? t("authFailed")); setSaving(false); return; }
    // Changing the password signs out every session (this one included), so
    // sign straight back in with the new one.
    const result = await signIn("credentials", { username, password, redirect: false });
    if (result?.error) { window.location.href = "/login"; return; }
    window.location.href = "/assets";
  }

  return (
    <AuthShell>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white mb-1">{t("choosePassword.heading")}</h1>
      <p className="text-sm text-stone-500 dark:text-gray-400 mb-8">{t("choosePassword.body")}</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Lets password managers save the new password against the right account. */}
        <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
        <div className="space-y-1.5">
          <Label htmlFor="new-password">{tSettings("account.newPassword")}</Label>
          <PasswordInput
            id="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            autoFocus
            required
          />
          <p className="text-xs text-gray-400 dark:text-gray-500">{t("passwordHint")}</p>
        </div>
        {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        <Button type="submit" className="w-full mt-2" disabled={saving || !password}>
          {saving ? <><Loader2 className="w-4 h-4 me-2 animate-spin" />{tCommon("saving")}</> : t("choosePassword.submit")}
        </Button>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full text-center text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          {tCommon("signOut")}
        </button>
      </form>
    </AuthShell>
  );
}
