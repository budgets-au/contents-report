import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseTags } from "@/lib/tags";
import { unstable_cache } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { notFound, redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatDate, CURRENCY_LOCALE_MAP } from "@/lib/utils";
import { LocalDate } from "@/components/ui/local-date";
import { Edit, Tag, Calendar, Shield, AlertCircle, Cpu, Lock } from "lucide-react";
import { AiProvenanceIcon, AiPriceSourcesPanel } from "@/components/assets/ai-price-info";
import { buildOrderBy } from "@/lib/asset-sort";
import { DeleteAssetButton } from "@/components/assets/delete-asset-button";
import { ImageGallery } from "@/components/assets/image-gallery";
import { ReceiptGallery } from "@/components/assets/receipt-gallery";
import { TagEditor } from "@/components/assets/tag-editor";
import { AssetNav } from "@/components/assets/asset-nav";
import { canViewProperty, canWriteAsset } from "@/lib/property-access";
import { AssetJournal } from "@/components/assets/asset-journal";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { InlineLocationPicker } from "@/components/assets/inline-location-picker";
import { InlinePropertyPicker } from "@/components/assets/inline-property-picker";
import { InlineConditionPicker } from "@/components/assets/inline-condition-picker";
import { InlineCategoryPicker } from "@/components/assets/inline-category-picker";
import { InlineQuantityPicker } from "@/components/assets/inline-quantity-picker";
import { ReadOnlyAssetFields } from "@/components/assets/read-only-asset-fields";
import { InlineTotalPrice } from "@/components/assets/inline-total-price";
import { getTranslations } from "next-intl/server";
import { PageMain } from "@/components/layout/page-main";

async function getNeighbors(assetId: string, userId: string, sp: Record<string, string>) {
  try {
    const search = sp.search ?? "";
    const category = sp.category ?? "";
    const tag = sp.tag ?? "";
    const sort = sp.sort?.trim() || "date-desc";
    const location = sp.location ?? "";

    const where: Record<string, unknown> = { userId };
    if (search) where.OR = [
      { name: { contains: search } },
      { brand: { contains: search } },
      { model: { contains: search } },
      { serialNumber: { contains: search } },
      { location: { contains: search } },
    ];
    if (category) where.category = category;
    if (location) where.location = location;
    if (tag) where.tags = { contains: `"${tag}"` };

    const orderBy = buildOrderBy(sort);

    // Use cursor-based queries to fetch only the immediate neighbours —
    // avoids loading up to 1000 IDs into memory.
    const [prevItems, nextItems] = await Promise.all([
      prisma.asset.findMany({ where, orderBy, select: { id: true }, cursor: { id: assetId }, take: -1 }),
      prisma.asset.findMany({ where, orderBy, select: { id: true }, cursor: { id: assetId }, skip: 1, take: 1 }),
    ]);
    return {
      prevId: prevItems[0]?.id ?? null,
      nextId: nextItems[0]?.id ?? null,
    };
  } catch {
    return { prevId: null, nextId: null };
  }
}

function ctxSuffix(sp: Record<string, string>): string {
  const p = new URLSearchParams();
  if (sp.search)   p.set("search", sp.search);
  if (sp.category) p.set("category", sp.category);
  if (sp.location) p.set("location", sp.location);
  if (sp.tag)      p.set("tag", sp.tag);
  if (sp.sort)     p.set("sort", sp.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export default async function AssetDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: Record<string, string>;
}) {
  const t = await getTranslations("assets");
  const tFields = await getTranslations("fields");
  const tActions = await getTranslations("actions");
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const hasCtx = !!(searchParams.search || searchParams.category || searchParams.tag || searchParams.sort);

  const userId = session.user.id;
  const assetId = params.id;

  const [asset, neighbors, userPrefs] = await Promise.all([
    unstable_cache(
      () => prisma.asset.findUnique({
        where: { id: assetId },
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
          documents: true,
          property: { select: { id: true, name: true } },
        },
      }),
      [`asset-detail-${assetId}`],
      { revalidate: 60, tags: [userAssetsTag(userId)] },
    )(),
    hasCtx
      ? unstable_cache(
          () => getNeighbors(assetId, userId, searchParams),
          [`asset-neighbors-${userId}-${assetId}-${new URLSearchParams(searchParams as Record<string, string>).toString()}`],
          { revalidate: 30, tags: [userAssetsTag(userId)] },
        )()
      : Promise.resolve({ prevId: null, nextId: null }),
    unstable_cache(
      () => prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),
      [`user-prefs-${userId}`],
      { revalidate: 300, tags: [`user-prefs-${userId}`] },
    )(),
  ]);

  if (!asset) notFound();
  if (asset.userId !== userId && !(asset.propertyId && (await canViewProperty(asset.propertyId, userId)))) notFound();

  // VIEW-shared accounts get a read-only page (the APIs refuse their writes anyway).
  const canWrite = await canWriteAsset(asset, userId);

  const currency = userPrefs?.currency ?? "AUD";
  const locale = CURRENCY_LOCALE_MAP[currency] ?? "en-AU";

  const { prevId, nextId } = neighbors;
  const isWarrantyExpired = asset.warrantyExpiry && new Date(asset.warrantyExpiry) < new Date();

  const suffix = ctxSuffix(searchParams);
  const prevHref = prevId ? `/assets/${prevId}${suffix}` : null;
  const nextHref = nextId ? `/assets/${nextId}${suffix}` : null;

  return (
    <div className="flex flex-col flex-1">
      <Topbar />
      <PageMain>
        <div>
          {/* Header */}
          <div className="flex items-center gap-2 min-w-0 mb-5">
            <div className="min-w-0 flex-1 flex items-baseline gap-2">
              <h2 className="text-xl lg:text-2xl font-bold font-display text-gray-900 dark:text-white truncate">{asset.name}</h2>
              {asset.quantity > 1 && (
                <span className="text-sm font-normal text-gray-500 dark:text-gray-400 shrink-0">× {asset.quantity}</span>
              )}
              {!canWrite && (
                <span className="self-center rounded-md px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 shrink-0">{t("viewOnly")}</span>
              )}
            </div>
            <AssetNav prevHref={prevHref} nextHref={nextHref} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1+2: Images + description — mobile order 1, desktop col 1-2 row 1 */}
            <div className="order-1 lg:col-span-2 lg:col-start-1 lg:row-start-1 space-y-6">
              <ImageGallery images={asset.images} assetName={asset.name} qrCodeAssetId={asset.qrCode ? asset.id : undefined} />

              {asset.description && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">{tFields("description")}</CardTitle></CardHeader>
                  <CardContent>
                    <p className="text-gray-600 dark:text-gray-200 text-sm leading-relaxed">{asset.description}</p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar — mobile order 2, desktop col 3 spanning rows 1-2 */}
            <div className="order-2 lg:col-start-3 lg:row-start-1 lg:row-span-2 space-y-4">

              {/* Card 1: Classification — tags, location, category, condition, quantity */}
              <Card>
                <CardContent className="p-4 space-y-4">
                  {canWrite ? (<>
                  <div>
                    <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2.5">{tFields("tags")}</p>
                    <TagEditor assetId={asset.id} initialTags={parseTags(asset.tags)} />
                  </div>
                  <div className="border-t border-gray-100 dark:border-gray-700/60" />
                  <div className="space-y-3">
                    <InlinePropertyPicker assetId={asset.id} initialPropertyName={asset.property?.name ?? null} />
                    <InlineLocationPicker key={asset.propertyId ?? "none"} assetId={asset.id} initialLocation={asset.location ?? null} propertyId={asset.propertyId ?? null} />
                    <InlineCategoryPicker assetId={asset.id} initialCategory={asset.category} />
                    <InlineConditionPicker assetId={asset.id} initialCondition={asset.condition} />
                    <InlineQuantityPicker assetId={asset.id} initialQuantity={asset.quantity} />
                  </div>
                  </>) : (
                    <ReadOnlyAssetFields
                      tags={parseTags(asset.tags)}
                      propertyName={asset.property?.name ?? null}
                      location={asset.location ?? null}
                      category={asset.category}
                      condition={asset.condition}
                      quantity={asset.quantity}
                    />
                  )}
                </CardContent>
              </Card>

              {/* Card 2: Identification — brand/model/serial (only if present) */}
              {(asset.brand || asset.model || asset.serialNumber) && (
                <Card>
                  <CardContent className="p-4 space-y-2.5">
                    {asset.brand && (
                      <div className="flex items-center gap-2 text-sm">
                        <Cpu className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="text-gray-500 dark:text-gray-400">{tFields("brand")}</span>
                        <span className="ms-auto font-medium text-gray-900 dark:text-white">{asset.brand}</span>
                      </div>
                    )}
                    {asset.model && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="w-4 h-4 shrink-0" />
                        <span className="ms-auto font-medium text-gray-900 dark:text-white">{asset.model}</span>
                      </div>
                    )}
                    {asset.serialNumber && (
                      <div className="flex items-center gap-2 text-sm">
                        <Tag className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="text-gray-500 dark:text-gray-400">{t("detail.serial")}</span>
                        <span className="ms-auto font-medium font-mono text-xs text-gray-900 dark:text-white">{asset.serialNumber}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Card 3: Value — price, purchase date, warranty (visually distinguished) */}
              {(asset.purchasePrice != null || asset.purchaseDate || asset.warrantyExpiry) && (
                <Card className="bg-blue-50/40 border-blue-100 dark:bg-blue-950/20 dark:border-blue-900/40">
                  <CardContent className="p-4 space-y-3">
                    {asset.purchasePrice != null && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-500 dark:text-gray-400">{tFields("price")}</span>
                          <div className="flex items-center gap-1.5">
                            {asset.priceLocked && <Lock className="w-3 h-3 text-amber-500 dark:text-amber-400" />}
                            <AiProvenanceIcon rrpIsEstimate={asset.rrpIsEstimate} priceLocked={asset.priceLocked} />
                            <span className="font-semibold text-gray-900 dark:text-white tabular-nums">{formatCurrency(asset.purchasePrice?.toString(), currency, locale)}</span>
                          </div>
                        </div>
                        <InlineTotalPrice assetId={asset.id} initialQuantity={asset.quantity} purchasePrice={Number(asset.purchasePrice)} currency={currency} locale={locale} />
                      </>
                    )}
                    {asset.purchaseDate && (
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="text-gray-500 dark:text-gray-400">{tFields("purchased")}</span>
                        <span className="ms-auto font-medium text-gray-900 dark:text-white">{formatDate(asset.purchaseDate)}</span>
                      </div>
                    )}
                    {asset.warrantyExpiry && (
                      <div className="flex items-center gap-2 text-sm">
                        {isWarrantyExpired ? (
                          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                        ) : (
                          <Shield className="w-4 h-4 text-green-400 shrink-0" />
                        )}
                        <span className="text-gray-500 dark:text-gray-400">{t("detail.warranty")}</span>
                        <span className={`ms-auto font-medium ${isWarrantyExpired ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                          {isWarrantyExpired ? t("detail.warrantyExpired") : ""}{formatDate(asset.warrantyExpiry)}
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* AI price sources */}
              <AiPriceSourcesPanel rrpNote={asset.rrpNote} rrpSources={asset.rrpSources as { url: string; title: string }[] | null} />


              {/* Receipts & Documents */}
              <ReceiptGallery assetId={asset.id} initialDocuments={asset.documents} readOnly={!canWrite} />
            </div>

            {/* 10: Journal — mobile order 3, desktop col 1-2 row 2 */}
            <div className="order-3 lg:col-span-2 lg:col-start-1 lg:row-start-2">
              <AssetJournal assetId={asset.id} readOnly={!canWrite} />
            </div>

            {/* 11: Dates + provenance legend — mobile order 4, desktop col 3 row 3 */}
            <div className="order-4 lg:col-start-3 lg:row-start-3 space-y-3">
              <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
                {t.rich("detail.addedUpdated", {
                  added: () => <LocalDate date={asset.createdAt} showTime />,
                  updated: () => <LocalDate date={asset.updatedAt} showTime />,
                })}
              </p>
            </div>
          </div>
        </div>

        {/* Floating action bar */}
        {canWrite && (
          <ActionBar label={tActions("toolbar")}>
            <DeleteAssetButton assetId={asset.id} />
            <ActionBarButton tone="primary" icon={Edit} label={tActions("edit")} href={`/assets/${asset.id}/edit${suffix}`} />
          </ActionBar>
        )}
      </PageMain>
    </div>
  );
}
