import { resolveSession } from "@/lib/share-context";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { propertyRole } from "@/lib/property-access";
import { Topbar } from "@/components/layout/topbar";
import { LocalDate } from "@/components/ui/local-date";
import { ActionBar } from "@/components/ui/action-bar";
import { PrintAction } from "@/components/ui/common-actions";
import { AuditRunner } from "@/components/audits/audit-runner";
import { DeleteAuditButton } from "@/components/audits/delete-audit-button";
import { MapPin } from "lucide-react";
import { PageMain } from "@/components/layout/page-main";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AuditDetailPage({ params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) redirect("/login");
  const t = await getTranslations("audits");
  const tFields = await getTranslations("fields");

  const audit = await prisma.roomAudit.findUnique({
    where: { id: params.id },
    select: {
      id: true, location: true, status: true, note: true, startedAt: true, completedAt: true, propertyId: true, performedById: true,
      property: { select: { name: true } },
      performedBy: { select: { username: true, name: true } },
      items: {
        orderBy: [{ checked: "desc" }, { checkedAt: "asc" }],
        select: {
          id: true, checked: true, assetId: true,
          asset: {
            select: {
              name: true, brand: true, model: true, serialNumber: true, quantity: true,
              images: { where: { isPrimary: true }, take: 1, select: { url: true } },
            },
          },
        },
      },
    },
  });
  if (!audit) notFound();

  const role = await propertyRole(audit.propertyId, resolved.userId);
  if (!role) notFound();
  const canEdit = role === "OWNER" || role === "EDIT";
  const isCompleted = audit.status === "COMPLETED";
  // Same rule as DELETE /api/audits/[id]: the owner, or the EDIT sharee who ran it.
  const canDelete = role === "OWNER" || (role === "EDIT" && audit.performedById === resolved.callerId);
  const deleteAction = canDelete ? <DeleteAuditButton auditId={audit.id} /> : null;
  const editable = canEdit && !isCompleted;

  const items = audit.items.map((i) => ({
    id: i.id,
    checked: i.checked,
    name: i.asset?.name ?? t("removedItem"),
    detail: i.asset
      ? [[i.asset.brand, i.asset.model].filter(Boolean).join(" "), i.asset.serialNumber ? tFields("serialShort", { serial: i.asset.serialNumber }) : ""].filter(Boolean).join(" · ")
      : "",
    qty: i.asset?.quantity ?? 1,
    imageUrl: i.asset?.images[0]?.url ?? null,
  }));

  const performer = audit.performedBy.name || audit.performedBy.username;

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={t("detailTitle")} />
      <PageMain>
        <div>
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">{audit.location}</h1>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{audit.property.name}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t.rich(isCompleted ? "auditedBy" : "startedBy", { name: performer, date: () => <LocalDate date={audit.completedAt ?? audit.startedAt} options={{ dateStyle: "medium", timeStyle: "short" }} /> })}
              </p>
            </div>
          </div>

          <AuditRunner auditId={audit.id} initialItems={items} editable={editable} note={audit.note} extraActions={deleteAction} />
        </div>
        {/* The running audit's bar lives in AuditRunner; otherwise the page has one. */}
        {!editable && (isCompleted || deleteAction) && (
          <ActionBar>
            {deleteAction}
            {isCompleted && <PrintAction />}
          </ActionBar>
        )}
      </PageMain>
    </div>
  );
}
