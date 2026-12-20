"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ActionBarButton } from "@/components/ui/action-bar";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Delete action for an audit page's ActionBar, with a confirmation dialog. */
export function DeleteAuditButton({ auditId }: { auditId: string }) {
  const router = useRouter();
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const t = useTranslations("audits.delete");
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setDeleting(true);
    setError("");
    const res = await fetch(`/api/audits/${auditId}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/audits");
      router.refresh();
      return;
    }
    const d = await res.json().catch(() => ({}));
    setError(d.error ?? t("failed"));
    setDeleting(false);
  }

  return (
    <>
      <ActionBarButton tone="danger" icon={Trash2} label={tActions("delete")} title={t("button")} onClick={() => setOpen(true)} busy={deleting} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmTitle")}</DialogTitle>
            <DialogDescription>
              {t("confirmBody")}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 p-2 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/30 dark:text-red-400">{error}</p>
          )}
          <div className="mt-4 flex justify-end gap-3">
            <DialogClose asChild>
              <Button variant="outline" disabled={deleting}>{tCommon("cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? tCommon("deleting") : t("button")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
