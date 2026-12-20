import Image from "next/image";
import { resolveSession } from "@/lib/share-context";
import { prisma } from "@/lib/prisma";
import { parseTags } from "@/lib/tags";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { Topbar } from "@/components/layout/topbar";
import { formatCurrency, CATEGORY_ICONS, CURRENCY_LOCALE_MAP } from "@/lib/utils";
import { AlertCircle, MapPin, Lock, Shield, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { ActionBar } from "@/components/ui/action-bar";
import { PrintAction, ScrollTopAction } from "@/components/ui/common-actions";
import { LocalDate } from "@/components/ui/local-date";
import { getTranslations } from "next-intl/server";
import { ReportFilters } from "@/components/report/report-filters";
import { parseReportSettings, REPORT_SETTINGS_COOKIE } from "@/lib/report-settings";
import { PageMain } from "@/components/layout/page-main";

function locationSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default async function ReportPage() {
  const resolved = await resolveSession();
  if (!resolved) redirect("/login");

  const t = await getTranslations("report");
  const tFields = await getTranslations("fields");
  const tCommon = await getTranslations("common");
  const tActions = await getTranslations("actions");
  const tNav = await getTranslations("nav");
  const tAssets = await getTranslations("assets");

  const settings = parseReportSettings(cookies().get(REPORT_SETTINGS_COOKIE)?.value);
  const { receipts: receiptsOnly, property: propertyId, location: locationFilter, group: groupBy, audit } = settings;

  const userId = resolved.userId;


  const getReportData = unstable_cache(
    async () => Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true, currency: true } }),
      prisma.asset.findMany({
        where: {
          userId,
          ...(receiptsOnly ? { documents: { some: { type: { in: ["receipt", "invoice"] } } } } : {}),
          ...(propertyId === "__none__" ? { propertyId: null } : propertyId ? { propertyId } : {}),
          ...(locationFilter === "__none__" ? { OR: [{ location: null }, { location: "" }] } : locationFilter ? { location: locationFilter } : {}),
        },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
        },
        orderBy: [{ location: "asc" }, { name: "asc" }],
      }),
    ]),
    [`report-${userId}-${groupBy}-${receiptsOnly ? "receipts" : "all"}-${propertyId || "all"}-${locationFilter || "all"}`],
    { revalidate: 60, tags: [userAssetsTag(userId)] },
  );

  const [[user, assets], userProperties, locationRows] = await Promise.all([
    getReportData(),
    prisma.property.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    // Distinct locations within the current property scope (ignores the location
    // filter itself) so the audit location picker lists every box/room.
    prisma.asset.findMany({
      where: {
        userId,
        ...(propertyId === "__none__" ? { propertyId: null } : propertyId ? { propertyId } : {}),
      },
      select: { location: true },
      distinct: ["location"],
      orderBy: { location: "asc" },
    }),
  ]);
  const locationOptions = locationRows
    .map((r) => r.location)
    .filter((l): l is string => !!l && l.trim() !== "");
  const propertyLabel = propertyId === "__none__"
    ? t("unassigned")
    : propertyId
    ? (userProperties.find((p) => p.id === propertyId)?.name ?? tFields("location"))
    : t("allLocations");

  const currency = user?.currency ?? "AUD";
  const locale = CURRENCY_LOCALE_MAP[currency] ?? "en-AU";
  const fmt = (v: Parameters<typeof formatCurrency>[0]) => formatCurrency(v, currency, locale);
  const reportDateOptions: Intl.DateTimeFormatOptions = { day: "2-digit", month: "long", year: "numeric" };

  // — Assets report data —
  const totalAssetValue = assets.reduce((s, a) => s + Number(a.purchasePrice ?? 0) * (a.quantity ?? 1), 0);
  const byLocation = assets.reduce<Record<string, typeof assets>>((acc, asset) => {
    const loc = asset.location || t("unassigned");
    if (!acc[loc]) acc[loc] = [];
    acc[loc].push(asset);
    return acc;
  }, {});
  const locationSummaries = Object.entries(byLocation).map(([loc, items]) => ({
    location: loc,
    items,
    purchaseTotal: items.reduce((s, a) => s + Number(a.purchasePrice ?? 0) * (a.quantity ?? 1), 0),
  }));
  const roomCount = Object.keys(byLocation).length;

  const byCategory = assets.reduce<Record<string, typeof assets>>((acc, asset) => {
    const cat = asset.category ?? "Other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(asset);
    return acc;
  }, {});
  const categorySummaries = Object.entries(byCategory)
    .map(([category, items]) => ({
      category,
      items,
      purchaseTotal: items.reduce((s, a) => s + Number(a.purchasePrice ?? 0) * (a.quantity ?? 1), 0),
    }))
    .sort((a, b) => b.purchaseTotal - a.purchaseTotal);
  const categoryCount = Object.keys(byCategory).length;

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={tNav("report")} />
      <ActionBar label={tActions("toolbar")}>
        {assets.length > 0 && <ScrollTopAction />}
        <PrintAction />
      </ActionBar>
      <PageMain>
        <div>

          {/* Page header */}
          <div className="flex items-start justify-between mb-4 print:mb-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h1 className="text-xl font-bold font-display text-gray-900 dark:text-white">
                  {tCommon("appName")}
                </h1>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("preparedFor", { name: user?.name || user?.username || "" })}</p>
              {/* In audit mode the date lives in the Checked-by/Date block below, so skip the auto report date here. */}
              {!audit && (
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("reportDate")}: <LocalDate date={new Date()} locale={locale} options={reportDateOptions} /></p>
              )}
            </div>
          </div>

          <ReportFilters
            settings={settings}
            properties={userProperties}
            locations={locationOptions}
          />

          {(
            assets.length === 0 ? (
              <div className="py-16 text-center">
                <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 dark:text-gray-400">{tAssets("noAssetsFound")}</p>
              </div>
            ) : audit ? (
              /* ── AUDIT CHECKLIST (offline tick-box) ──────────── */
              <div className="space-y-6">
                {/* Checked-by / date header */}
                <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-2 border-gray-300 dark:border-gray-600 rounded-lg px-4 py-3 text-sm">
                  <div><span className="text-gray-500 dark:text-gray-400">{tFields("location")}</span> <span className="font-medium text-gray-900 dark:text-white">{propertyLabel}</span></div>
                  <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">{t("checkedBy")}<span className="inline-block border-b border-gray-400 dark:border-gray-500 w-40 h-4" /></div>
                  <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">{tCommon("date")}<span className="inline-block border-b border-gray-400 dark:border-gray-500 w-32 h-4" /></div>
                </div>

                {locationSummaries.map(({ location, items }) => (
                  <div key={location} className="break-inside-avoid">
                    {/* Box / location header */}
                    <div className="flex items-center gap-2 mb-2 pb-1.5 border-b-2 border-gray-800 dark:border-gray-300">
                      <span className="text-lg">📦</span>
                      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{location}</h2>
                      <span className="text-xs text-gray-500 dark:text-gray-400">{t("groupCount", { count: items.length })}</span>
                      <div className="flex-1" />
                      <span className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{t("dateChecked")}<span className="inline-block border-b border-gray-400 dark:border-gray-500 w-28 h-4" /></span>
                    </div>
                    {/* Items with tick boxes */}
                    <ul>
                      {items.map((asset) => (
                        <li key={asset.id} className="flex items-center gap-3 py-1.5 border-b border-gray-100 dark:border-gray-800 break-inside-avoid">
                          <span className="inline-block w-5 h-5 border-2 border-gray-500 dark:border-gray-400 rounded-sm flex-shrink-0" aria-hidden="true" />
                          <div className="relative w-10 h-10 flex-shrink-0 overflow-hidden rounded bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                            {asset.images[0]
                              ? <Image fill src={asset.images[0].url} alt="" className="object-cover" sizes="40px" />
                              : <span className="text-base">{CATEGORY_ICONS[asset.category] ?? "📦"}</span>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {asset.quantity > 1 && <span className="text-gray-500 dark:text-gray-400 font-normal">{asset.quantity} × </span>}{asset.name}
                            </p>
                            {(asset.brand || asset.model || asset.serialNumber) && (
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                {[asset.brand, asset.model].filter(Boolean).join(" ")}
                                {asset.serialNumber ? ` · ${tFields("serialShort", { serial: asset.serialNumber })}` : ""}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                <p className="text-xs text-gray-400 text-center print:pt-4">
                  {t.rich("auditFooter", { count: assets.length, date: () => <LocalDate date={new Date()} locale={locale} options={reportDateOptions} /> })}
                </p>
              </div>
            ) : (
              <div className="space-y-8">
                {groupBy === "category" ? (
                  <>
                    {/* Value by Category summary */}
                    <div id="value-by-category" className="scroll-mt-4">
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <LayoutGrid className="w-4 h-4" /> {t("valueByCategory")}
                      </h3>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 dark:bg-gray-800 text-start">
                            <th className="px-3 py-2.5 font-medium text-gray-600 dark:text-gray-300 rounded-s-lg">{t("byCategory")}</th>
                            <th className="px-3 py-2.5 font-medium text-gray-600 dark:text-gray-300 text-center">{tNav("assets")}</th>
                            <th className="px-3 py-2.5 font-medium text-gray-600 dark:text-gray-300 text-end rounded-e-lg">{t("value")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                          {categorySummaries.map(({ category, items, purchaseTotal }) => (
                            <tr key={category}>
                              <td className="px-3 py-2.5">
                                <a href={`#category-${locationSlug(category)}`} className="font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5">
                                  <span>{CATEGORY_ICONS[category] ?? "📦"}</span>{category}
                                </a>
                              </td>
                              <td className="px-3 py-2.5 text-center text-gray-600 dark:text-gray-300">{items.length}</td>
                              <td className="px-3 py-2.5 text-end text-gray-900 dark:text-white">{fmt(purchaseTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Per-category detail sections */}
                    {categorySummaries.map(({ category, items, purchaseTotal }) => (
                      <div key={category} id={`category-${locationSlug(category)}`} className="scroll-mt-4">
                        {/* Group header */}
                        <div className="flex items-center gap-2 mb-3 bg-blue-800 dark:bg-blue-900 rounded-lg px-3 py-2.5">
                          <h2 className="text-xl font-semibold text-white">{category}</h2>
                          <span className="text-xs text-blue-200 bg-blue-700 dark:bg-blue-800 rounded-full px-2 py-0.5">{items.length}</span>
                          <div className="flex-1" />
                          <span className="text-sm font-medium text-blue-100">{fmt(purchaseTotal)}</span>
                        </div>
                        {/* Rows */}
                        <div className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
                          {items.map((asset) => (
                            <Link
                              key={asset.id}
                              href={`/assets/${asset.id}`}
                              className="flex items-stretch min-h-[72px] hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors print:hover:bg-transparent"
                            >
                              <div className="relative w-16 overflow-hidden bg-gray-100 dark:bg-gray-700 flex-shrink-0 flex items-center justify-center self-stretch my-[2px] border-e border-gray-200 dark:border-gray-700">
                                {asset.images[0]
                                  ? <Image fill src={asset.images[0].url} alt={tAssets("photoAlt", { name: asset.name })} className="object-cover" sizes="64px" />
                                  : <span className="text-xl">{CATEGORY_ICONS[asset.category] ?? "📦"}</span>}
                              </div>
                              <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center">
                                <p className="font-medium text-gray-900 dark:text-white truncate">
                                  {asset.quantity > 1 && <span className="text-gray-500 dark:text-gray-400 font-normal">{asset.quantity} × </span>}{asset.name}
                                </p>
                                {(asset.brand || asset.model || asset.serialNumber) && (
                                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                    {[asset.brand, asset.model].filter(Boolean).join(" ")}
                                    {asset.serialNumber ? ` · ${asset.serialNumber}` : ""}
                                  </p>
                                )}
                                {asset.location && (
                                  <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{asset.location}</p>
                                )}
                              </div>
                              <div className="flex-shrink-0 flex items-center justify-end gap-1 px-3 min-w-[80px]">
                                {asset.priceLocked && <Lock className="w-3 h-3 text-amber-500 dark:text-amber-400" />}
                                <span className="font-medium text-gray-900 dark:text-white text-sm">{fmt(asset.purchasePrice != null ? (Number(asset.purchasePrice) * (asset.quantity ?? 1)).toString() : undefined)}</span>
                              </div>
                            </Link>
                          ))}
                        </div>
                        {/* Subtotal */}
                        <div className="flex items-center justify-between px-3 py-2 border-t border-gray-200 dark:border-gray-700">
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("categorySubtotal")}</span>
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">{fmt(purchaseTotal)}</span>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    {/* Value by Room summary */}
                    <div id="value-by-room" className="scroll-mt-4">
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <MapPin className="w-4 h-4" /> {t("valueByRoom")}
                      </h3>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 dark:bg-gray-800 text-start">
                            <th className="px-3 py-2.5 font-medium text-gray-600 dark:text-gray-300 rounded-s-lg">{tFields("room")}</th>
                            <th className="px-3 py-2.5 font-medium text-gray-600 dark:text-gray-300 text-center">{tNav("assets")}</th>
                            <th className="px-3 py-2.5 font-medium text-gray-600 dark:text-gray-300 text-end rounded-e-lg">{t("value")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                          {locationSummaries.map(({ location, items, purchaseTotal }) => (
                            <tr key={location}>
                              <td className="px-3 py-2.5">
                                <a href={`#location-${locationSlug(location)}`} className="font-medium text-blue-600 dark:text-blue-400 hover:underline">
                                  {location}
                                </a>
                              </td>
                              <td className="px-3 py-2.5 text-center text-gray-600 dark:text-gray-300">{items.length}</td>
                              <td className="px-3 py-2.5 text-end text-gray-900 dark:text-white">{fmt(purchaseTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Per-location detail sections */}
                    {locationSummaries.map(({ location, items, purchaseTotal }) => (
                      <div key={location} id={`location-${locationSlug(location)}`} className="scroll-mt-4">
                        {/* Group header */}
                        <div className="flex items-center gap-2 mb-3 bg-blue-800 dark:bg-blue-900 rounded-lg px-3 py-2.5">
                          <MapPin className="w-4 h-4 text-blue-300" />
                          <h2 className="text-xl font-semibold text-white">{location}</h2>
                          <span className="text-xs text-blue-200 bg-blue-700 dark:bg-blue-800 rounded-full px-2 py-0.5">{items.length}</span>
                          <div className="flex-1" />
                          <span className="text-sm font-medium text-blue-100">{fmt(purchaseTotal)}</span>
                        </div>
                        {/* Rows */}
                        <div className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
                          {items.map((asset) => (
                            <Link
                              key={asset.id}
                              href={`/assets/${asset.id}`}
                              className="flex items-stretch min-h-[72px] hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors print:hover:bg-transparent"
                            >
                              <div className="relative w-16 overflow-hidden bg-gray-100 dark:bg-gray-700 flex-shrink-0 flex items-center justify-center self-stretch my-[2px] border-e border-gray-200 dark:border-gray-700">
                                {asset.images[0]
                                  ? <Image fill src={asset.images[0].url} alt={tAssets("photoAlt", { name: asset.name })} className="object-cover" sizes="64px" />
                                  : <span className="text-xl">{CATEGORY_ICONS[asset.category] ?? "📦"}</span>}
                              </div>
                              <div className="flex-1 min-w-0 py-2.5 px-3 flex flex-col justify-center">
                                <p className="font-medium text-gray-900 dark:text-white truncate">
                                  {asset.quantity > 1 && <span className="text-gray-500 dark:text-gray-400 font-normal">{asset.quantity} × </span>}{asset.name}
                                </p>
                                {(asset.brand || asset.model || asset.serialNumber) && (
                                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                    {[asset.brand, asset.model].filter(Boolean).join(" ")}
                                    {asset.serialNumber ? ` · ${asset.serialNumber}` : ""}
                                  </p>
                                )}
                                {parseTags(asset.tags).length > 0 && (
                                  <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{parseTags(asset.tags).join(" · ")}</p>
                                )}
                              </div>
                              <div className="flex-shrink-0 flex items-center justify-end gap-1 px-3 min-w-[80px]">
                                {asset.priceLocked && <Lock className="w-3 h-3 text-amber-500 dark:text-amber-400" />}
                                <span className="font-medium text-gray-900 dark:text-white text-sm">{fmt(asset.purchasePrice != null ? (Number(asset.purchasePrice) * (asset.quantity ?? 1)).toString() : undefined)}</span>
                              </div>
                            </Link>
                          ))}
                        </div>
                        {/* Subtotal */}
                        <div className="flex items-center justify-between px-3 py-2 border-t border-gray-200 dark:border-gray-700">
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("roomSubtotal")}</span>
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">{fmt(purchaseTotal)}</span>
                        </div>
                      </div>
                    ))}
                  </>
                )}

                {/* Grand total */}
                <div className="flex items-center justify-between border-t-2 border-gray-200 dark:border-gray-700 pt-4 px-1">
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("grandTotalAssets")}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {t("itemsAcross", {
                        items: assets.length,
                        groups: groupBy === "category"
                          ? t("acrossCategories", { count: categoryCount })
                          : t("acrossRooms", { count: roomCount }),
                      })}
                    </p>
                  </div>
                  <p className="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{fmt(totalAssetValue)}</p>
                </div>

                <p className="text-xs text-gray-400 text-center print:pt-4">
                  {t.rich("footer", { date: () => <LocalDate date={new Date()} locale={locale} options={reportDateOptions} />, currency })}
                </p>
              </div>
            )
          )}
        </div>
      </PageMain>
    </div>
  );
}
