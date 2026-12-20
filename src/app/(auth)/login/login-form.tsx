"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth/auth-shell";

export function LoginForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/assets";
  const error = searchParams.get("error");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [sessionOnly, setSessionOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFormError("");

    const result = await signIn("credentials", {
      username,
      password,
      sessionOnly: sessionOnly ? "true" : "false",
      redirect: false,
    });

    if (result?.error) {
      setFormError(t("invalidCredentials"));
      setLoading(false);
    } else {
      const dest =
        typeof callbackUrl === "string" &&
        callbackUrl.startsWith("/") &&
        !callbackUrl.startsWith("//")
          ? callbackUrl
          : "/assets";
      router.refresh();
      router.push(dest);
    }
  }

  return (
    <AuthShell>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white mb-1">
        {t("signInHeading")}
      </h1>
      <p className="text-sm text-stone-500 dark:text-gray-400 mb-8">{t("tagline")}</p>

      {(error || formError) && (
        <div
          role="alert"
          className="mb-5 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400"
        >
          {formError || t("authFailed")}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="username">{t("usernameLabel")}</Label>
          <Input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">{t("passwordLabel")}</Label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={sessionOnly}
            onChange={(e) => setSessionOnly(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500 flex-shrink-0"
          />
          <span className="text-sm text-gray-600 dark:text-gray-400">
            {t("sharedComputer")}
          </span>
        </label>

        <Button type="submit" className="w-full mt-2" disabled={loading}>
          {loading ? (
            <><Loader2 className="w-4 h-4 me-2 animate-spin" />{t("signingIn")}</>
          ) : t("signIn")}
        </Button>
      </form>

      {/* No email in a self-hosted install: password recovery goes through an admin. */}
      <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">{t("forgotHint")}</p>
    </AuthShell>
  );
}
