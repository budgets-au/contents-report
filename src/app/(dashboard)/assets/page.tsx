import { resolveSession } from "@/lib/share-context";
import { prisma } from "@/lib/prisma";
import { CURRENCY_LOCALE_MAP } from "@/lib/utils";
import { redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { userAssetsTag } from "@/lib/cache";
import { cookies } from "next/headers";
import Link from "next/link";
import { Topbar } from "@/components/layout/topbar";
import { Package, Tag, X, Building2, MapPin, Layers } from "lucide-react";
import { AssetList } from "@/components/assets/asset-list";
import { AssetSort } from "@/components/assets/asset-sort";
import { buildOrderBy } from "@/lib/asset-sort";
import { FilterPicker } from "@/components/assets/filter-picker";
import { ClearFiltersLink } from "@/components/assets/clear-filters-link";
import { getTranslations } from "next-intl/server";
import { WelcomeBanner } from "@/components/assets/welcome-banner";
import { sharedPropertyIds } from "@/lib/property-access";
import { PageMain } from "@/components/layout/page-main";


interface AssetsPageProps {
  searchParams: { search?: string; category?: string; location?: string; sort?: string; tag?: string; property?: string; welcome?: string; firstAsset?: string };
}

export default async function AssetsPage({ searchParams }: AssetsPageProps) {
  const t = await getTranslations("assets");
  const tNav = await getTranslations("nav");
  const tFields = await getTranslations("fields");
  const resolved = await resolveSession();
  if (!resolved) redirect("/login");

  const userId = resolved.userId;


  const search = searchParams.search ?? "";
  const tagFilter = searchParams.tag ?? "";
  const showWelcome = searchParams.welcome === "1";
  const savedSort = cookies().get("asset-sort")?.value ?? "date-desc";
  const sort = searchParams.sort?.trim() || savedSort;
  const orderBy = buildOrderBy(sort);

  // Filters persist across navigation via cookies (same pattern as sort).
  // URL params take precedence; cookies are used as fallback when the user
  // returns to /assets without explicit params (e.g. via the nav sidebar).
  const cookieStore = cookies();
  const savedProperty = cookieStore.get("asset-filter-property")?.value ?? "";
  const savedLocation = cookieStore.get("asset-filter-location")?.value ?? "";
  const savedCategory = cookieStore.get("asset-filter-category")?.value ?? "";

  const category = searchParams.category ?? decodeURIComponent(savedCategory);
  const locationFilter = searchParams.location ?? decodeURIComponent(savedLocation);

  // Properties the user owns OR that are shared with them (for the filter picker).
  const shareIds = await sharedPropertyIds(userId, "VIEW");
  const userProperties = await unstable_cache(
    async () => {
      const [owned, shared] = await Promise.all([
        prisma.property.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true } }),
        prisma.property.findMany({ where: { shares: { some: { userId } } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
      ]);
      return [...owned, ...shared];
    },
    [`user-properties-${userId}-${shareIds.join(".")}`],
    { revalidate: 300, tags: [userAssetsTag(userId)] },
  )();

  const propertyFilter = searchParams.property ?? decodeURIComponent(savedProperty);

  // Ownership scope: own assets + assets in properties shared with the user.
  const ownership = shareIds.length
    ? { OR: [{ userId }, { propertyId: { in: shareIds } }] }
    : { userId };
  const and: Record<string, unknown>[] = [ownership];

  if (search) {
    and.push({ OR: [
      { name: { contains: search } },
      { brand: { contains: search } },
      { model: { contains: search } },
      { serialNumber: { contains: search } },
      { location: { contains: search } },
    ] });
  }

  if (category) and.push({ category });
  if (locationFilter === "__none__") and.push({ OR: [{ location: null }, { location: "" }] });
  else if (locationFilter) and.push({ location: locationFilter });
  if (tagFilter) and.push({ tags: { contains: `"${tagFilter}"` } });
  if (propertyFilter) and.push({ propertyId: propertyFilter });

  const where: Record<string, unknown> = { AND: and };

  const getAssetsPage = unstable_cache(
    async () => Promise.all([
      prisma.asset.findMany({
        where,
        include: { images: { where: { isPrimary: true }, take: 1 }, property: { select: { name: true } } },
        orderBy,
        take: 20,
      }),
      prisma.asset.count({ where }),
    ]),
    [`assets-page-${userId}-${shareIds.join(".")}-${search}-${category}-${locationFilter}-${tagFilter}-${propertyFilter}-${sort}`],
    { revalidate: 60, tags: [userAssetsTag(userId)] },
  );

  const [
    [assets, total],
    userCategories,
    locationOptions,
    userPrefs,
    totalLocationCount,
  ] = await Promise.all([
    getAssetsPage(),
    unstable_cache(
      () => prisma.userCategory.findMany({
        where: { userId },
        orderBy: [{ isSystem: "desc" }, { name: "asc" }],
        select: { name: true, icon: true },
      }),
      [`user-categories-${userId}`],
      { revalidate: 300, tags: [`user-prefs-${userId}`] },
    )(),
    // Only show locations that have at least one asset
    propertyFilter
      ? unstable_cache(
          () => prisma.asset.groupBy({
            by: ["location"],
            where: { userId, propertyId: propertyFilter, location: { not: null } },
            orderBy: { location: "asc" },
          }).then((rows) => rows.filter((r) => r.location).map((r) => ({ name: r.location as string }))),
          [`property-asset-locations-${userId}-${propertyFilter}`],
          { revalidate: 120, tags: [userAssetsTag(userId)] },
        )()
      : unstable_cache(
          () => prisma.asset.groupBy({
            by: ["location"],
            where: { userId, location: { not: null } },
            orderBy: { location: "asc" },
          }).then((rows) => rows.filter((r) => r.location).map((r) => ({ name: r.location as string }))),
          [`user-locations-${userId}`],
          { revalidate: 120, tags: [userAssetsTag(userId)] },
        )(),
    unstable_cache(
      () => prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),
      [`user-prefs-${userId}`],
      { revalidate: 300, tags: [`user-prefs-${userId}`] },
    )(),
    unstable_cache(
      () => prisma.propertyLocation.count({ where: { property: { userId } } }),
      [`user-location-count-${userId}`],
      { revalidate: 300, tags: [userAssetsTag(userId)] },
    )(),
  ]);

  const currency = userPrefs?.currency ?? "AUD";
  const locale = CURRENCY_LOCALE_MAP[currency] ?? "en-AU";

  // Right after onboarding: confirm what was set up (default property + its rooms).
  const welcomeProperty = showWelcome ? userProperties[0] ?? null : null;
  const welcomeRooms = welcomeProperty
    ? await prisma.propertyLocation.count({ where: { propertyId: welcomeProperty.id } })
    : 0;

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={tNav("assets")} />

      {/* Sticky filter bar — outside <main> so main's padding-top doesn't cause it to shift before sticking */}
      <div className="sticky top-14 lg:top-16 z-20 px-4 lg:px-6 bg-stone-50 dark:bg-gray-950 py-3 border-b border-stone-200 dark:border-gray-800">
        {tagFilter && (
          <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
            <Tag className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
            <span className="text-sm font-medium text-blue-800 dark:text-blue-200 flex-1">
              {tagFilter}
            </span>
            <Link href="/assets" aria-label={t("clearFilters")} className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200">
              <X className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        )}
        {!tagFilter && (
          <div className="flex justify-between items-start gap-2">
            <div className="flex flex-col gap-2">
              {userProperties.length > 0 && (
                <div className="flex items-center gap-2">
                  <FilterPicker
                    paramName="property"
                    options={userProperties.map((p) => ({ label: p.name, value: p.id }))}
                    current={propertyFilter}
                    iconNode={<Building2 className="w-4 h-4 text-gray-400 shrink-0" />}
                    label={tFields("location")}
                  />

                </div>
              )}
              <FilterPicker
                paramName="location"
                options={[
                  { label: tFields("noRoom"), value: "__none__" },
                  ...(locationOptions as { name: string }[]).map((l) => ({ label: l.name, value: l.name })),
                ]}
                current={locationFilter}
                iconNode={<MapPin className="w-4 h-4 text-gray-400 shrink-0" />}
                label={tFields("room")}
              />
            </div>
            <div className="flex flex-col gap-2 items-end">
              <FilterPicker
                paramName="category"
                options={userCategories.map((c) => ({ label: `${c.icon} ${c.name}`, value: c.name }))}
                current={category}
                iconNode={<Layers className="w-4 h-4 text-gray-400 shrink-0" />}
                label={tFields("category")}
              />
              <AssetSort defaultSort={sort} />
            </div>
          </div>
        )}
      </div>

      <PageMain width="full" className="pt-0 lg:pt-0">
        {showWelcome && <WelcomeBanner propertyName={welcomeProperty?.name ?? null} rooms={welcomeRooms} />}

        {/* First-item success moment */}
        {searchParams.firstAsset === "1" && (
          <div className="mb-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
            <p className="font-semibold text-green-800 dark:text-green-200 text-sm">{t("firstAsset.heading")}</p>
            <p className="text-xs text-green-700 dark:text-green-300 mt-0.5">{t("firstAsset.subheading")}</p>
            <Link href="/assets/new/item" className="inline-block mt-2 text-xs font-medium text-green-700 dark:text-green-300 underline underline-offset-2">
              {t("firstAsset.cta")}
            </Link>
          </div>
        )}

        {/* Asset list */}
        {assets.length === 0 ? (
          (search || category || locationFilter || tagFilter || propertyFilter) ? (
            /* Filtered empty state — keep simple */
            <div className="text-center py-20">
              <Package className="w-14 h-14 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-300 text-lg mb-2">{t("noAssetsFound")}</p>
              <p className="text-gray-400 dark:text-gray-500 text-sm mb-6">
                {category
                  ? t("noAssetsInCategory", { category })
                  : propertyFilter
                  ? t("noAssetsInProperty", { property: userProperties.find(p => p.id === propertyFilter)?.name ?? propertyFilter })
                  : locationFilter === "__none__"
                  ? tFields("noRoom")
                  : locationFilter
                  ? t("noAssetsInLocation", { location: locationFilter })
                  : tagFilter
                  ? t("noAssetsWithTag", { tag: tagFilter })
                  : t("tryAdjustingSearch")}
              </p>
              <ClearFiltersLink label={t("clearFilters")} />
            </div>
          ) : (
            /* True empty state — teach the workflow */
            <div className="py-12 px-4 max-w-lg mx-auto">
              {/* Value proposition */}
              <div className="text-center mb-10">
                <h2 className="text-xl font-semibold font-display text-gray-900 dark:text-white mb-2">{t("emptyState.heading")}</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{t("emptyState.subheading")}</p>
              </div>

              {/* Two paths */}
              <div className="space-y-3 mb-8">

                {/* Rooms nudge — shown when user has a property but no rooms */}
                {userProperties.length > 0 && totalLocationCount === 0 && (
                  <Link
                    href="/settings?tab=properties"
                    className="group flex items-center gap-4 p-4 rounded-xl border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 hover:border-amber-400 dark:hover:border-amber-600 hover:shadow-sm transition-all"
                  >
                    <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center flex-shrink-0 group-hover:bg-amber-200 dark:group-hover:bg-amber-800/60 transition-colors">
                      <MapPin className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900 dark:text-white text-sm">{t("emptyState.addRoomsTitle")}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">{t("emptyState.addRoomsDesc")}</p>
                    </div>
                    <svg className="w-4 h-4 text-gray-300 dark:text-gray-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                )}

                {/* Capture path */}
                <Link
                  href="/worklist/capture"
                  className="group flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-violet-400 dark:hover:border-violet-600 hover:shadow-sm transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-900/50 flex items-center justify-center flex-shrink-0 group-hover:bg-violet-200 dark:group-hover:bg-violet-800/60 transition-colors">
                    {/* Camera icon inline SVG */}
                    <svg className="w-5 h-5 text-violet-600 dark:text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900 dark:text-white text-sm">{t("addType.captureFirst")}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">{t("emptyState.captureDesc")}</p>
                  </div>
                  <svg className="w-4 h-4 text-gray-300 dark:text-gray-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>

                {/* Direct add path */}
                <Link
                  href="/assets/new/item"
                  className="group flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-sm transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-200 dark:group-hover:bg-blue-800/60 transition-colors">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900 dark:text-white text-sm">{t("addType.item")}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">{t("emptyState.addDesc")}</p>
                  </div>
                  <svg className="w-4 h-4 text-gray-300 dark:text-gray-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </div>

              {/* Reassurance */}
              <p className="text-center text-xs text-gray-400 dark:text-gray-500">{t("emptyState.reassurance")}</p>
            </div>
          )
        ) : (
          <AssetList assets={assets} total={total} listCtx={{ search, category, location: locationFilter, tag: tagFilter, sort, property: propertyFilter }} properties={userProperties} currency={currency} locale={locale} />
        )}
      </PageMain>
    </div>
  );
}
