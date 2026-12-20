"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Copy, KeyRound, Loader2, RefreshCw, ShieldCheck, ShieldOff, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PasswordInput } from "@/components/ui/password-input";
import { LocalDate } from "@/components/ui/local-date";
import { generatePassword, passwordProblem } from "@/lib/password-validation";

export interface ManagedUser {
  id: string;
  name: string | null;
  username: string;
  isAdmin: boolean;
  mustChangePassword: boolean;
  itemCount: number;
  createdAt: string;
}

// Admin → Users. A self-hosted install has no email, so the admin creates each
// account and hands over its details in person; by default the password is
// temporary and the person picks their own when they first sign in. The same
// goes for a forgotten password: the admin resets it to a new temporary one.
export function UserManager({ users, currentUserId }: { users: ManagedUser[]; currentUserId: string }) {
  const t = useTranslations("admin.users");
  const [handover, setHandover] = useState<Handover | null>(null);
  const others = users.filter((u) => u.id !== currentUserId);

  return (
    <div className="space-y-6">
      <AddUserCard onCreated={setHandover} />

      <Card>
        <CardHeader>
          <CardTitle>{t("peopleTitle", { count: users.length })}</CardTitle>
          <CardDescription>{t("peopleDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {users.map((u) => (
              <UserRow key={u.id} user={u} isSelf={u.id === currentUserId} isOnlyAdmin={u.isAdmin && !others.some((o) => o.isAdmin)} onReset={setHandover} />
            ))}
          </ul>
        </CardContent>
      </Card>

      <HandoverDialog handover={handover} onClose={() => setHandover(null)} />
    </div>
  );
}

type Handover = { kind: "created" | "reset"; username: string; password: string; temporary: boolean };

// ---- add a person ---------------------------------------------------------

function AddUserCard({ onCreated }: { onCreated: (h: Handover) => void }) {
  const t = useTranslations("admin.users");
  const tAuth = useTranslations("auth");
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState(() => generatePassword());
  const [temporary, setTemporary] = useState(true);
  const [makeAdmin, setMakeAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const problem = passwordProblem(password, { username });
    if (problem) { setError(tAuth(`passwordRules.${problem}`)); return; }
    setSaving(true);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() || undefined, username, password, isAdmin: makeAdmin, mustChangePassword: temporary }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { setError(data.error ?? t("addFailed")); return; }
    onCreated({ kind: "created", username: username.trim().toLowerCase(), password, temporary });
    setName(""); setUsername(""); setPassword(generatePassword()); setMakeAdmin(false); setTemporary(true);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><UserPlus className="w-4 h-4" /> {t("addTitle")}</CardTitle>
        <CardDescription>{t("addDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-username">{tAuth("usernameLabel")}</Label>
              <Input id="new-username" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={t("usernamePlaceholder")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-name">{t.rich("nameLabel", { muted })}</Label>
              <Input id="new-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={100} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-password">{tAuth("passwordLabel")}</Label>
            <div className="flex gap-2">
              <div className="flex-1 max-w-sm">
                <PasswordInput id="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" defaultVisible />
              </div>
              <Button type="button" variant="outline" onClick={() => setPassword(generatePassword())} title={t("generate")} aria-label={t("generate")}>
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500">{t("passwordHelp")}</p>
          </div>

          <div className="space-y-2">
            <Checkbox checked={temporary} onChange={setTemporary}>
              {t.rich("temporaryFirst", { muted })}
            </Checkbox>
            <Checkbox checked={makeAdmin} onChange={setMakeAdmin}>
              {t("adminOption")}
            </Checkbox>
          </div>

          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <Button type="submit" disabled={saving || !username.trim() || !password} className="w-full sm:w-auto">
            {saving ? <><Loader2 className="w-4 h-4 me-2 animate-spin" />{t("adding")}</> : <><UserPlus className="w-4 h-4 me-2" />{t("addButton")}</>}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ---- one person -----------------------------------------------------------

function UserRow({ user, isSelf, isOnlyAdmin, onReset }: { user: ManagedUser; isSelf: boolean; isOnlyAdmin: boolean; onReset: (h: Handover) => void }) {
  const t = useTranslations("admin.users");
  const tSettings = useTranslations("settings");
  const tCommon2 = useTranslations("common");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<"reset" | "delete" | null>(null);

  async function toggleAdmin() {
    const msg = user.isAdmin
      ? t("confirmRemoveAdmin", { username: user.username })
      : t("confirmMakeAdmin", { username: user.username });
    if (!confirm(msg)) return;
    setBusy(true); setError("");
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin: !user.isAdmin }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error ?? t("adminChangeFailed")); return; }
    router.refresh();
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 font-medium text-gray-900 dark:text-white">
          <span className="truncate">{user.name || user.username}</span>
          {isSelf && <span className="text-xs font-normal text-gray-400 dark:text-gray-500">{t("you")}</span>}
          {user.isAdmin && <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">{t("adminBadge")}</span>}
          {user.mustChangePassword && (
            <span title={t("temporaryBadgeTitle")} className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">{t("temporaryBadge")}</span>
          )}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {user.name ? <>{user.username} · </> : null}
          {t.rich("rowSummary", { count: user.itemCount, date: () => <LocalDate date={user.createdAt} options={{ dateStyle: "medium" }} /> })}
        </p>
        {error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isSelf ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/settings?tab=account"><KeyRound className="w-3.5 h-3.5 me-1.5" />{tSettings("account.changePassword")}</Link>
          </Button>
        ) : (
          <>
            <Button variant="outline" size="sm" onClick={() => setDialog("reset")} disabled={busy}>
              <KeyRound className="w-3.5 h-3.5 me-1.5" />{t("resetPassword")}
            </Button>
            <Button variant="outline" size="sm" onClick={toggleAdmin} disabled={busy || isOnlyAdmin}>
              {busy ? <Loader2 className="w-3.5 h-3.5 me-1.5 animate-spin" /> : user.isAdmin ? <ShieldOff className="w-3.5 h-3.5 me-1.5" /> : <ShieldCheck className="w-3.5 h-3.5 me-1.5" />}
              {user.isAdmin ? t("removeAdmin") : t("makeAdmin")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDialog("delete")}
              disabled={busy || user.isAdmin}
              title={user.isAdmin ? t("removeAdminFirst") : undefined}
              className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              <Trash2 className="w-3.5 h-3.5 me-1.5" />{tCommon2("delete")}
            </Button>
          </>
        )}
      </div>

      {!isSelf && (
        <>
          <ResetPasswordDialog user={user} open={dialog === "reset"} onClose={() => setDialog(null)} onDone={(h) => { setDialog(null); onReset(h); router.refresh(); }} />
          <DeleteUserDialog user={user} open={dialog === "delete"} onClose={() => setDialog(null)} />
        </>
      )}
    </li>
  );
}

function ResetPasswordDialog({ user, open, onClose, onDone }: { user: ManagedUser; open: boolean; onClose: () => void; onDone: (h: Handover) => void }) {
  const t = useTranslations("admin.users");
  const tSettings = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const [password, setPassword] = useState(() => generatePassword());
  const [temporary, setTemporary] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    const problem = passwordProblem(password, { username: user.username });
    if (problem) { setError(tAuth(`passwordRules.${problem}`)); return; }
    setSaving(true);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, mustChangePassword: temporary }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { setError(data.error ?? t("resetFailed")); return; }
    onDone({ kind: "reset", username: user.username, password, temporary });
    setPassword(generatePassword()); setTemporary(true);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); setError(""); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("resetTitle", { name: user.name || user.username })}</DialogTitle>
          <DialogDescription>{t("resetDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`reset-${user.id}`}>{tSettings("account.newPassword")}</Label>
            <div className="flex gap-2">
              <div className="flex-1">
                <PasswordInput id={`reset-${user.id}`} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" defaultVisible />
              </div>
              <Button type="button" variant="outline" onClick={() => setPassword(generatePassword())} title={t("generate")} aria-label={t("generate")}>
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <Checkbox checked={temporary} onChange={setTemporary}>
            {t.rich("temporaryNext", { muted })}
          </Checkbox>
          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild><Button variant="outline">{tCommon("cancel")}</Button></DialogClose>
          <Button onClick={save} disabled={saving || !password}>
            {saving ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <KeyRound className="w-4 h-4 me-2" />}{t("resetPassword")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DeleteUserDialog({ user, open, onClose }: { user: ManagedUser; open: boolean; onClose: () => void }) {
  const t = useTranslations("admin.users");
  const tSettings = useTranslations("settings");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setDeleting(true); setError("");
    const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setDeleting(false);
    if (!res.ok) { setError(data.error ?? t("deleteFailed")); return; }
    onClose();
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); setError(""); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteTitle", { name: user.name || user.username })}</DialogTitle>
          <DialogDescription>
            {user.itemCount > 0 ? t("deleteWithItems", { count: user.itemCount }) : t("deleteNoItems")}
            {" "}{t("deleteKeep")}
          </DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild><Button variant="outline">{tCommon("cancel")}</Button></DialogClose>
          <Button variant="destructive" onClick={remove} disabled={deleting}>
            {deleting ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <Trash2 className="w-4 h-4 me-2" />}{tSettings("account.deleteAccount")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---- hand the details over ------------------------------------------------

function HandoverDialog({ handover, onClose }: { handover: Handover | null; onClose: () => void }) {
  const t = useTranslations("admin.users");
  const tAuth2 = useTranslations("auth");
  const tCommon = useTranslations("common");
  const [copied, setCopied] = useState(false);
  if (!handover) return null;
  const text = `${tAuth2("usernameLabel")}: ${handover.username}\n${tAuth2("passwordLabel")}: ${handover.password}`;

  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked: the details are on screen */ }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) { onClose(); setCopied(false); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{handover.kind === "created" ? t("handoverCreated") : t("handoverReset")}</DialogTitle>
          <DialogDescription>{t("handoverDescription", { username: handover.username })}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg bg-gray-50 p-4 font-mono text-sm dark:bg-gray-800">
          <dt className="font-sans text-gray-500 dark:text-gray-400">{tAuth2("usernameLabel")}</dt>
          <dd className="break-all text-gray-900 dark:text-white">{handover.username}</dd>
          <dt className="font-sans text-gray-500 dark:text-gray-400">{tAuth2("passwordLabel")}</dt>
          <dd className="break-all text-gray-900 dark:text-white">{handover.password}</dd>
        </dl>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {handover.temporary ? t("handoverTemporary") : t("handoverKept")}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={copy}>
            {copied ? <Check className="w-4 h-4 me-2" /> : <Copy className="w-4 h-4 me-2" />}{copied ? tCommon("copied") : t("copyDetails")}
          </Button>
          <DialogClose asChild><Button>{t("done")}</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Rich-text tag for "(optional)" / "(recommended)" asides.
const muted = (chunks: React.ReactNode) => <span className="font-normal text-gray-400 dark:text-gray-500">{chunks}</span>;

function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600"
      />
      <span className="text-sm text-gray-600 dark:text-gray-400">{children}</span>
    </label>
  );
}
