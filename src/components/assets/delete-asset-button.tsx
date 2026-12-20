"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionBarButton } from "@/components/ui/action-bar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { useTranslations } from "next-intl";

/** Delete action for the item page's ActionBar, with a confirmation dialog. */
export function DeleteAssetButton({ assetId }: { assetId: string }) {
  const router = useRouter();
  const t = useTranslations('assets');
  const tCommon = useTranslations('common');
  const tActions = useTranslations('actions');
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/assets/${assetId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? t('deleteFailed'));
      }
      router.push("/assets");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('deleteFailed'));
      setDeleting(false);
    }
  }

  return (
    <>
      <ActionBarButton tone="danger" icon={Trash2} label={tActions('delete')} title={t('delete.title')} onClick={() => setOpen(true)} busy={deleting} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('delete.title')}</DialogTitle>
            <DialogDescription>
              {t('delete.description')}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</p>
          )}
          <div className="flex gap-3 justify-end mt-4">
            <DialogClose asChild>
              <Button variant="outline" disabled={deleting}>{tCommon('cancel')}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? tCommon('deleting') : t('delete.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
