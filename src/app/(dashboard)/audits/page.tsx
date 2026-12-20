import { resolveSession } from "@/lib/share-context";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Topbar } from "@/components/layout/topbar";
import { LocalDate } from "@/components/ui/local-date";
import { ClipboardCheck, ClipboardList, Building2, MapPin, ChevronRight } from "lucide-react";
import { sharedPropertyIds } from "@/lib/property-access";
import { StartAuditForm } from "@/components/audits/start-audit-form";
import { PageMain } from "@/components/layout/page-main";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AuditsPage() {
  const resolved = await resolveSession();
  if (!resolved) redirect("/login");
  const userId = resolved.userId;
  const t = await getTranslations("audits");

  const editableShared = await sharedPropertyIds(userId, "EDIT");
  const viewableShared = await sharedPropertyIds(userId, "VIEW");

  // Properties the user can start an audit in (owned + edit-shared), with room options.
  const [owned, editShared] = await Promise.all([
    prisma.property.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true } }),
    editableShared.length
      ? prisma.property.findMany({ where: { id: { in: editableShared } }, orderBy: { name: "asc" }, select: { id: true, name: true } })
      : Promise.resolve([]),
  ]);
  const startableProps = [...owned, ...editShared];
  const startableIds = startableProps.map((p) => p.id);

  const [locRows, assetLocRows, audits] = await Promise.all([
    startableIds.length
      ? prisma.propertyLocation.findMany({ where: { propertyId: { in: startableIds } }, select: { propertyId: true, name: true } })
      : Promise.resolve([] as { propertyId: string; name: string }[]),
    startableIds.length
      ? prisma.asset.findMany({ where: { propertyId: { in: startableIds }, location: { not: null } }, select: { propertyId: true, location: true }, distinct: ["propertyId", "location"] })
      : Promise.resolve([] as { propertyId: string; location: string | null }[]),
    prisma.roomAudit.findMany({
      where: { OR: [{ accountId: userId }, { propertyId: { in: viewableShared } }] },
      orderBy: { startedAt: "desc" },
      select: {
        id: true, location: true, status: true, startedAt: true, completedAt: true,
        property: { select: { name: true } },
        performedBy: { select: { username: true, name: true } },
        items: { select: { checked: true } },
      },
    }),
  ]);

  // Build per-property room lists (defined locations ∪ ad-hoc asset locations).
  const roomsByProp = new Map<string, Set<string>>();
  for (const id of startableIds) roomsByProp.set(id, new Set());
  for (const r of locRows) roomsByProp.get(r.propertyId)?.add(r.name);
  for (const r of assetLocRows) {
    if (r.propertyId && r.location) roomsByProp.get(r.propertyId)?.add(r.location);
  }
  const propertiesWithRooms = startableProps.map((p) => ({ ...p, rooms: Array.from(roomsByProp.get(p.id) ?? []).sort((a, b) => a.localeCompare(b)) }));

  const inProgress = audits.filter((a) => a.status === "IN_PROGRESS");
  const completed = audits.filter((a) => a.status === "COMPLETED");
  const performer = (a: { performedBy: { username: string; name: string | null } }) => a.performedBy.name || a.performedBy.username;

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={t("title")} />
      <PageMain>
        <div className="space-y-8">

          <StartAuditForm properties={propertiesWithRooms} />

          {inProgress.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-2">
                <ClipboardList className="w-4 h-4" /> {t("inProgress")}
              </h2>
              <div className="space-y-2">
                {inProgress.map((a) => {
                  const total = a.items.length;
                  const done = a.items.filter((i) => i.checked).length;
                  return (
                    <Link key={a.id} href={`/audits/${a.id}`} className="flex items-center gap-3 p-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors">
                      <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{a.location} <span className="text-gray-400 font-normal">· {a.property.name}</span></p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{t.rich("inProgressRow", { done, total, date: () => <LocalDate date={a.startedAt} options={{ dateStyle: "medium", timeStyle: "short" }} /> })}</p>
                      </div>
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-300">{t("resume")}</span>
                      <ChevronRight className="w-4 h-4 text-gray-400 rtl:rotate-180" />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4" /> {t("completed")}
            </h2>
            {completed.length === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-500 py-6 text-center">{t("noneCompleted")}</p>
            ) : (
              <div className="space-y-2">
                {completed.map((a) => {
                  const total = a.items.length;
                  const present = a.items.filter((i) => i.checked).length;
                  const missing = total - present;
                  return (
                    <Link key={a.id} href={`/audits/${a.id}`} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{a.location} <span className="text-gray-400 font-normal">· {a.property.name}</span></p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {t.rich("completedRow", { present, missing, name: performer(a), date: () => <LocalDate date={a.completedAt ?? a.startedAt} options={{ dateStyle: "medium" }} /> })}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400 rtl:rotate-180" />
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </PageMain>
    </div>
  );
}
