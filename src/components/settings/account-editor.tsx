"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { signIn, signOut } from "next-auth/react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { passwordProblem } from "@/lib/password-validation";
import { Check, Pencil, X, Loader2, Lock, TriangleAlert } from "lucide-react";
import { SUPPORTED_CURRENCIES } from "@/lib/utils";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

interface AccountEditorProps {
  initialName: string | null;
  initialUsername: string;
  hasPassword: boolean;
  initialCurrency: string;
  initialLanguage: string;
}

export function AccountEditor({ initialName, initialUsername, hasPassword, initialCurrency, initialLanguage }: AccountEditorProps) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const tAuth = useTranslations("auth");
  const [name, setName] = useState(initialName ?? "");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(name);
  const [nameError, setNameError] = useState("");
  const [nameSaving, setNameSaving] = useState(false);

  const [username, setUsername] = useState(initialUsername);
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState(initialUsername);
  const [usernameError, setUsernameError] = useState("");
  const [usernameSaving, setUsernameSaving] = useState(false);

  const [currency, setCurrency] = useState(initialCurrency);
  const [currencySaving, setCurrencySaving] = useState(false);
  const [currencyError, setCurrencyError] = useState("");
  const [currencyDone, setCurrencyDone] = useState(false);

  const [language, setLanguage] = useState(initialLanguage);
  const [languageSaving, setLanguageSaving] = useState(false);
  const [languageError, setLanguageError] = useState("");
  const [languageDone, setLanguageDone] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordDone, setPasswordDone] = useState(false);

  async function saveName() {
    setNameSaving(true);
    setNameError("");
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameDraft }),
    });
    const data = await res.json();
    setNameSaving(false);
    if (!res.ok) { setNameError(data.error ?? tc("somethingWentWrong")); return; }
    setName(nameDraft);
    setEditingName(false);
  }

  async function saveUsername() {
    setUsernameSaving(true);
    setUsernameError("");
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: usernameDraft }),
    });
    const data = await res.json();
    setUsernameSaving(false);
    if (!res.ok) { setUsernameError(data.error ?? tc("somethingWentWrong")); return; }
    setUsername(data.username ?? usernameDraft.trim().toLowerCase());
    setEditingUsername(false);
  }

  async function saveLanguage(newLanguage: string) {
    setLanguageSaving(true);
    setLanguageError("");
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: newLanguage }),
    });
    const data = await res.json();
    setLanguageSaving(false);
    if (!res.ok) { setLanguageError(data.error ?? tc("somethingWentWrong")); return; }
    setLanguage(newLanguage);
    setLanguageDone(true);
    // Reload so next-intl picks up the new locale cookie
    setTimeout(() => window.location.reload(), 300);
  }

  async function saveCurrency(newCurrency: string) {
    setCurrencySaving(true);
    setCurrencyError("");
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: newCurrency }),
    });
    const data = await res.json();
    setCurrencySaving(false);
    if (!res.ok) { setCurrencyError(data.error ?? tc("somethingWentWrong")); return; }
    setCurrency(newCurrency);
    setCurrencyDone(true);
    setTimeout(() => setCurrencyDone(false), 2000);
  }

  async function savePassword() {
    setPasswordError("");
    const problem = passwordProblem(newPassword, { username });
    if (problem) { setPasswordError(tAuth(`passwordRules.${problem}`)); return; }
    setPasswordSaving(true);
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setPasswordSaving(false); setPasswordError(data.error ?? tc("somethingWentWrong")); return; }
    // A new password signs out every session, this one too — sign back in with it.
    await signIn("credentials", { username, password: newPassword, redirect: false });
    setPasswordSaving(false);
    setPasswordDone(true);
    setCurrentPassword(""); setNewPassword("");
    setTimeout(() => { setShowPasswordForm(false); setPasswordDone(false); }, 2000);
  }

  return (
    <div className="space-y-4 text-sm">
      {/* Name row */}
      <div>
        {editingName ? (
          <div className="space-y-2">
            <Label>{t("account.nameLabel")}</Label>
            <div className="flex gap-2">
              <Input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") saveName(); if (e.key === "Escape") setEditingName(false); }}
                maxLength={100}
                autoFocus
                className="h-9"
              />
              <Button size="sm" onClick={saveName} disabled={nameSaving} className="h-9 px-3" aria-label={tc("save")}>
                {nameSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setEditingName(false); setNameDraft(name); }} className="h-9 px-3" aria-label={tc("cancel")}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
            {nameError && <p role="alert" className="text-xs text-red-600">{nameError}</p>}
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <span className="text-gray-500 dark:text-gray-400">{t("account.nameLabel")}</span>
              <span className="ms-4 font-medium dark:text-gray-200">{name || "—"}</span>
            </div>
            <Button size="sm" variant="ghost" onClick={() => { setNameDraft(name); setEditingName(true); }} aria-label={t("account.editName")} className="h-8 px-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Username row — editable */}
      <div>
        {editingUsername ? (
          <div className="space-y-2">
            <Label>{tAuth("usernameLabel")}</Label>
            <div className="flex gap-2">
              <Input
                value={usernameDraft}
                onChange={(e) => setUsernameDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") saveUsername(); if (e.key === "Escape") setEditingUsername(false); }}
                maxLength={30}
                autoFocus
                autoComplete="off"
                className="h-9"
              />
              <Button size="sm" onClick={saveUsername} disabled={usernameSaving} className="h-9 px-3" aria-label={tc("save")}>
                {usernameSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setEditingUsername(false); setUsernameDraft(username); }} className="h-9 px-3" aria-label={tc("cancel")}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
            {usernameError && <p role="alert" className="text-xs text-red-600">{usernameError}</p>}
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <span className="text-gray-500 dark:text-gray-400">{tAuth("usernameLabel")}</span>
              <span className="ms-4 font-medium dark:text-gray-200">{username}</span>
            </div>
            <Button size="sm" variant="ghost" onClick={() => { setUsernameDraft(username); setEditingUsername(true); }} aria-label={t("account.editUsername")} title={t("account.editUsername")} className="h-8 px-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Language */}
      <div>
        <div className="flex items-center justify-between">
          <Label className="text-gray-500 dark:text-gray-400 font-normal">{tc("language")}</Label>
          <div className="flex items-center gap-2">
            {languageSaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
            {languageDone && <Check className="w-3.5 h-3.5 text-green-600" />}
            <select
              value={language}
              onChange={(e) => saveLanguage(e.target.value)}
              disabled={languageSaving}
              className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 px-2 pe-7 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.flag} {l.name}</option>
              ))}
            </select>
          </div>
        </div>
        {languageError && <p role="alert" className="text-xs text-red-600 mt-1">{languageError}</p>}
      </div>

      {/* Currency */}
      <div>
        <div className="flex items-center justify-between">
          <Label className="text-gray-500 dark:text-gray-400 font-normal">{tc("currency")}</Label>
          <div className="flex items-center gap-2">
            {currencySaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
            {currencyDone && <Check className="w-3.5 h-3.5 text-green-600" />}
            <select
              value={currency}
              onChange={(e) => saveCurrency(e.target.value)}
              disabled={currencySaving}
              className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 px-2 pe-7 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
              ))}
            </select>
          </div>
        </div>
        {currencyError && <p role="alert" className="text-xs text-red-600 mt-1">{currencyError}</p>}
      </div>

      {/* Password */}
      {hasPassword && (
        <div>
          {showPasswordForm ? (
            <div className="space-y-3 pt-1 border-t border-gray-100 dark:border-gray-700">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 pt-2">{t("account.changePassword")}</p>
              <div className="space-y-1.5">
                <Label htmlFor="current-password">{t("account.currentPassword")}</Label>
                <PasswordInput id="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" className="h-9 max-w-sm" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">{t("account.newPassword")}</Label>
                <PasswordInput id="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && savePassword()} autoComplete="new-password" className="h-9 max-w-sm" />
                <p className="text-xs text-gray-400 dark:text-gray-500">{tAuth("passwordHint")}</p>
              </div>
              {passwordError && <p role="alert" className="text-xs text-red-600">{passwordError}</p>}
              {passwordDone && <p className="text-xs text-green-600">{t("account.passwordUpdated")}</p>}
              <div className="flex gap-2">
                <Button onClick={savePassword} disabled={passwordSaving || !currentPassword || !newPassword} className="h-9">
                  {passwordSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin me-1.5" /> : null}
                  {t("account.updatePassword")}
                </Button>
                <Button variant="outline" onClick={() => { setShowPasswordForm(false); setPasswordError(""); }} className="h-9">{tc("cancel")}</Button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowPasswordForm(true)}
              className="flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:underline mt-1"
            >
              <Lock className="w-3.5 h-3.5" /> {t("account.changePassword")}
            </button>
          )}
        </div>
      )}

      {/* Danger Zone */}
      <DeleteAccountSection t={t} tc={tc} />
    </div>
  );
}

function DeleteAccountSection({
  t,
  tc,
}: {
  t: ReturnType<typeof useTranslations<"settings">>;
  tc: ReturnType<typeof useTranslations<"common">>;
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    if (confirmText !== "DELETE") return;
    setDeleting(true);
    setError("");
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: "DELETE" }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? tc("somethingWentWrong"));
      setDeleting(false);
      return;
    }
    // Account deleted — sign out via NextAuth to clear all session cookies before redirecting
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <div className="pt-4 border-t border-red-100 dark:border-red-900/30">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400 hover:underline"
        >
          <TriangleAlert className="w-3.5 h-3.5" /> {t("account.deleteAccount")}
        </button>
      ) : (
        <div className="space-y-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
          <p className="text-sm font-medium text-red-700 dark:text-red-300 flex items-center gap-1.5">
            <TriangleAlert className="w-3.5 h-3.5" /> {t("account.dangerZone")}
          </p>
          <p className="text-xs text-red-600 dark:text-red-400">{t("account.deleteAccountWarning")}</p>
          <div className="space-y-1.5">
            <Label className="text-xs text-red-700 dark:text-red-300">{t("account.deleteAccountPrompt")}</Label>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="h-8 text-sm font-mono border-red-300 dark:border-red-700 focus-visible:ring-red-500"
              placeholder={t("account.deleteConfirmWord")}
              autoComplete="off"
            />
          </div>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={confirmText !== "DELETE" || deleting}
              className="h-8 text-xs"
            >
              {deleting ? <Loader2 className="w-3 h-3 animate-spin me-1.5" /> : null}
              {deleting ? tc("deleting") : t("account.deleteAccountBtn")}
            </Button>
            <Button
              variant="outline"
              onClick={() => { setOpen(false); setConfirmText(""); setError(""); }}
              className="h-8 text-xs"
            >
              {tc("cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
