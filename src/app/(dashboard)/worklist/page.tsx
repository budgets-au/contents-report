export const dynamic = "force-dynamic";

import { resolveSession } from "@/lib/share-context";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { WorklistView } from "@/components/worklist/worklist-view";
import { WorklistTabPicker } from "@/components/worklist/worklist-tab-picker";
import { MissingCostList } from "@/components/worklist/missing-cost-list";
import { MissingReceiptsList } from "@/components/worklist/missing-receipts-list";
import { getTranslations } from "next-intl/server";
import type { WorklistPhoto } from "@prisma/client";
import { PageMain } from "@/components/layout/page-main";

interface WorklistPageProps {
  searchParams: { tab?: string; location?: string };
}

export default async function WorklistPage({ searchParams }: WorklistPageProps) {
  const resolved = await resolveSession();
  if (!resolved) redirect("/login");

  const t = await getTranslations("worklist");
  const tNav = await getTranslations("nav");
  const tab = searchParams.tab ?? "photos";
  const location = searchParams.location ?? "";
  const userId = resolved.userId;

  const PAGE_SIZE = 20;
  const photoWhere: { userId: string; location?: string | null } = { userId };
  if (location) photoWhere.location = location;

  const [photos, photosTotal, locationOptions] = await (tab === "photos"
    ? Promise.all([
        prisma.worklistPhoto.findMany({
          where: photoWhere,
          orderBy: [{ location: "asc" }, { createdAt: "asc" }],
          take: PAGE_SIZE,
        }),
        prisma.worklistPhoto.count({ where: photoWhere }),
        prisma.worklistPhoto.findMany({
          where: { userId },
          select: { location: true },
          distinct: ["location"],
          orderBy: { location: "asc" },
        }),
      ])
    : Promise.resolve([[], 0, []] as [WorklistPhoto[], number, { location: string | null }[]]));

  const PAGE_SIZE_MISSING = 20;

  const [missingCostAssets, missingCostTotal, missingReceiptAssets, missingReceiptTotal] = await Promise.all([
    tab === "cost" ? prisma.asset.findMany({
      where: { userId, purchasePrice: null },
      include: { images: { where: { isPrimary: true }, take: 1 } },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE_MISSING,
    }) : Promise.resolve([]),
    tab === "cost" ? prisma.asset.count({
      where: { userId, purchasePrice: null },
    }) : Promise.resolve(0),
    tab === "receipts" ? prisma.asset.findMany({
      where: { userId, documents: { none: { type: "receipt" } } },
      include: { images: { where: { isPrimary: true }, take: 1 } },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE_MISSING,
    }) : Promise.resolve([]),
    tab === "receipts" ? prisma.asset.count({
      where: { userId, documents: { none: { type: "receipt" } } },
    }) : Promise.resolve(0),
  ]);

  const tabs = [
    { id: "photos", label: t("tabNewPhotos"), count: tab === "photos" ? photosTotal : undefined },
    { id: "cost", label: t("tabMissingPrice"), count: tab === "cost" ? missingCostTotal : undefined },
    { id: "receipts", label: t("tabMissingReceipts"), count: tab === "receipts" ? missingReceiptTotal : undefined },
  ];

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={tNav("worklist")} />
      <PageMain>
        {/* Tab picker */}
        <div className="mb-6">
          <WorklistTabPicker tabs={tabs} currentTab={tab} currentLocation={location} />
        </div>

        {tab === "photos" && (
          <>
            {photosTotal > 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                {t("photosWaiting", { count: photosTotal })}
              </p>
            )}
            {(() => {
              const locations = locationOptions
                .map((l) => l.location)
                .filter((l): l is string => !!l);
              return (
                <WorklistView
                  photos={photos}
                  initialTotal={photosTotal}
                  locations={locations}
                  currentLocation={location}
                />
              );
            })()}
          </>
        )}

        {tab === "cost" && <MissingCostList assets={missingCostAssets} initialTotal={missingCostTotal} />}
        {tab === "receipts" && <MissingReceiptsList assets={missingReceiptAssets} initialTotal={missingReceiptTotal} />}
      </PageMain>
    </div>
  );
}
