"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, Loader2, Plus, X } from "lucide-react";

export type InventoryOption = { name: string; label: string; active: boolean };

interface InventoryPanelProps {
  /** Every inventory (admins only); null for non-admins, who just see the active one. */
  inventories: InventoryOption[] | null;
  activeLabel: string | null;
  /** Called when the name link is followed (closes the mobile drawer). */
  onNavigate?: () => void;
}

// Top-of-sidebar panel: shows the active inventory; admins can switch to another
// one or create a new one. Switching affects every user of the app.
export function InventoryPanel({ inventories, activeLabel, onNavigate }: InventoryPanelProps) {
  const t = useTranslations("admin.workspacePanel");
  const tCommon = useTranslations("common");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [switchAfterCreate, setSwitchAfterCreate] = useState(true);

  if (!activeLabel && !inventories) return null;

  function afterSwitch(stillSignedIn: boolean) {
    if (stillSignedIn) {
      window.location.reload();
    } else {
      alert(t("switchedSignedOut"));
      window.location.href = "/login";
    }
  }

  async function request(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? tCommon("requestFailed"));
      return data as { name?: string; switched?: boolean; stillSignedIn?: boolean };
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("requestFailed"));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function switchTo(inv: InventoryOption) {
    if (!confirm(t("switchConfirm", { name: inv.label }))) return;
    const data = await request(`/api/admin/databases/${encodeURIComponent(inv.name)}/open`, { method: "POST" });
    if (data) afterSwitch(data.stillSignedIn ?? true);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const data = await request("/api/admin/databases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, switchTo: switchAfterCreate }),
    });
    if (!data) return;
    if (data.switched) afterSwitch(data.stillSignedIn ?? true);
    else window.location.reload(); // refresh the list
  }

  return (
    <div className="px-4 pt-4">
      <div className="rounded-lg bg-[#27384f] p-3 space-y-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-[#7a9bb5]">{t("label")}</p>
        <div className="flex items-center gap-1">
          {/* The name is a home link (back to the item list); switching is the chevron. */}
          <Link
            href="/assets"
            onClick={onNavigate}
            title={t("goToItems")}
            className="min-w-0 flex-1 truncate rounded-md text-base font-semibold text-white hover:text-blue-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
          >
            {(inventories?.find((i) => i.active))?.label ?? activeLabel}
          </Link>
          {busy && <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#7a9bb5]" />}
          {inventories && (
            <Select.Root
              value={inventories?.find((i) => i.active)?.name ?? ""}
              onValueChange={(value) => {
                const inv = inventories.find((i) => i.name === value);
                if (inv && !inv.active) switchTo(inv);
              }}
              disabled={busy}
            >
              <Select.Trigger
                aria-label={t("switch")}
                title={t("switch")}
                className="shrink-0 p-1 rounded-md text-[#7a9bb5] hover:text-white hover:bg-[#2f4560] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 transition-colors data-[state=open]:text-white data-[state=open]:bg-[#2f4560]"
              >
                <ChevronDown className="w-4 h-4" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  position="popper"
                  side="bottom"
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-[200px] max-h-[var(--radix-select-content-available-height)] overflow-hidden rounded-lg border border-[#2a3f58] bg-[#1e2d40] shadow-lg"
                >
                  <Select.Viewport className="p-1 overflow-y-auto">
                    {inventories.map((inv) => (
                      <Select.Item
                        key={inv.name}
                        value={inv.name}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-sm rounded-md cursor-pointer select-none text-white hover:bg-[#2f4560] focus:outline-none focus:bg-[#2f4560]"
                      >
                        <Select.ItemText>{inv.label}</Select.ItemText>
                        <Select.ItemIndicator><Check className="w-4 h-4 text-blue-400" /></Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          )}
          {inventories && (
            <button
              type="button"
              onClick={() => { setCreating((v) => !v); setError(""); }}
              className="shrink-0 p-1 rounded-md text-[#7a9bb5] hover:text-white hover:bg-[#2f4560] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
              aria-label={creating ? t("cancelNew") : t("newWorkspace")}
              title={creating ? tCommon("cancel") : t("newWorkspace")}
              disabled={busy}
            >
              {creating ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          )}
        </div>

        {inventories && creating && (
          <form onSubmit={create} className="space-y-2 pt-2">
            <label htmlFor="inventory-new" className="sr-only">{t("newName")}</label>
            <input
              id="inventory-new"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t("namePlaceholder")}
              maxLength={60}
              autoFocus
              className="w-full rounded-lg bg-[#1e2d40] border border-[#2a3f58] text-white placeholder:text-[#5a7a95] text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <label className="flex items-center gap-2 text-xs text-[#a9c0d4]">
              <input type="checkbox" checked={switchAfterCreate} onChange={(e) => setSwitchAfterCreate(e.target.checked)} className="rounded" />
              {t("switchNow")}
            </label>
            <button
              type="submit"
              disabled={!newName.trim() || busy}
              className="flex items-center justify-center gap-2 w-full rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium px-3 py-2 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : t("create")}
            </button>
          </form>
        )}

        {error && <p className="text-xs text-red-400">{error}</p>}
      </div>
    </div>
  );
}
