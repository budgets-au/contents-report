import { auth } from "@/lib/auth";
import { LocalDate } from "@/components/ui/local-date";
import { redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Plug, SlidersHorizontal, BarChart2 } from "lucide-react";
import { UserManager, type ManagedUser } from "@/components/admin/user-manager";
import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { ApiStatusTab } from "@/components/settings/api-status-tab";
import { AiModelsTab } from "@/components/settings/ai-models-tab";
import { CacheCard } from "@/components/settings/cache-card";
import { AiCallAnalysisCard } from "@/components/settings/ai-call-analysis-card";
import { AdminNav } from "@/components/admin/admin-nav";
import { LocationTemplatesTab } from "@/components/admin/location-templates-tab";
import { BackupTab } from "@/components/admin/backup-tab";
import { InventoriesTab } from "@/components/admin/inventories-tab";
import { getAppSettings } from "@/lib/app-settings";
import { getModelPricing } from "@/lib/ai-model-options";
import { PageMain } from "@/components/layout/page-main";

const VALID_TABS = ["users", "stats", "models", "api", "locations", "inventories", "backup"] as const;
type Tab = (typeof VALID_TABS)[number];

interface AdminPageProps {
  searchParams: { tab?: string };
}

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  if (!session.user.isAdmin) redirect("/settings");

  const rawTab = searchParams.tab ?? "users";
  const tab: Tab = (VALID_TABS as readonly string[]).includes(rawTab) ? (rawTab as Tab) : "users";

  const [tSettings, tNav, tUsage] = await Promise.all([
    getTranslations("settings"),
    getTranslations("nav"),
    getTranslations("admin.usage"),
  ]);
  const tAdmin = await getTranslations("admin");
  const tReport = await getTranslations("report");
  const tNav2 = await getTranslations("nav");

  type StatsData = {
    totalUsers: number;
    totalAssets: number;
    totalAiUsed: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    users: { id: string; name: string | null; username: string; isAdmin: boolean; assetCount: number; aiUsed: number; inputTokens: number; outputTokens: number; lastActive: Date }[];
    callsByFeature: { feature: string; count: number; avgInput: number; avgOutput: number; avgImages: number; avgCacheCreation: number; avgCacheRead: number; totalInput: number; totalOutput: number; totalCacheCreation: number; totalCacheRead: number }[];
    cacheByFeature: { feature: string; entries: number; hits: number }[];
    cacheExpiredCount: number;
  };

  let statsData: StatsData | null = null;
  let appSettings: { identifyModel: string; rrpModel: string } | null = null;
  let locationTemplates: { id: string; name: string; description: string | null; items: { id: string; name: string; sortOrder: number }[] }[] = [];

  let managedUsers: ManagedUser[] = [];
  if (tab === "users") {
    const rows = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, username: true, isAdmin: true, mustChangePassword: true, createdAt: true, _count: { select: { assets: true } } },
    });
    managedUsers = rows.map((u) => ({
      id: u.id, name: u.name, username: u.username, isAdmin: u.isAdmin,
      mustChangePassword: u.mustChangePassword, itemCount: u._count.assets, createdAt: u.createdAt.toISOString(),
    }));
  }

  if (tab === "locations") {
    locationTemplates = await prisma.locationTemplate.findMany({
      orderBy: { sortOrder: "asc" },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });
  }

  if (tab === "stats") {
    appSettings = await getAppSettings();
    statsData = await unstable_cache(
      async () => {
        const [totalAssets, userRows, callsByFeatureRaw, cacheByFeatureRaw, cacheExpiredCount] = await Promise.all([
          prisma.asset.count(),
          prisma.user.findMany({
            orderBy: { updatedAt: "desc" },
            select: {
              id: true,
              name: true,
              username: true,
              isAdmin: true,
              updatedAt: true,
              aiUsageMonth: true,
              inputTokensMonth: true,
              outputTokensMonth: true,
              _count: { select: { assets: true } },
            },
          }),
          prisma.aiUsageLog.groupBy({
            by: ["feature"],
            _count: { id: true },
            _avg: { inputTokens: true, outputTokens: true, imageCount: true, cacheCreationTokens: true, cacheReadTokens: true },
            _sum: { inputTokens: true, outputTokens: true, cacheCreationTokens: true, cacheReadTokens: true },
          }),
          prisma.aiResultCache.groupBy({
            by: ["feature"],
            _count: { id: true },
            _sum: { hitCount: true },
          }),
          prisma.aiResultCache.count({ where: { expiresAt: { lt: new Date() } } }),
        ]);

        return {
          totalUsers: userRows.length,
          totalAssets,
          totalAiUsed: userRows.reduce((sum, u) => sum + u.aiUsageMonth, 0),
          totalInputTokens: userRows.reduce((sum, u) => sum + u.inputTokensMonth, 0),
          totalOutputTokens: userRows.reduce((sum, u) => sum + u.outputTokensMonth, 0),
          users: userRows.map((u) => ({
            id: u.id,
            name: u.name,
            username: u.username,
            isAdmin: u.isAdmin,
            assetCount: u._count.assets,
            aiUsed: u.aiUsageMonth,
            inputTokens: u.inputTokensMonth,
            outputTokens: u.outputTokensMonth,
            lastActive: u.updatedAt,
          })),
          callsByFeature: callsByFeatureRaw.map((r) => ({
            feature: r.feature,
            count: r._count.id,
            avgInput: Math.round(r._avg.inputTokens ?? 0),
            avgOutput: Math.round(r._avg.outputTokens ?? 0),
            avgImages: Math.round((r._avg.imageCount ?? 0) * 10) / 10,
            avgCacheCreation: Math.round(r._avg.cacheCreationTokens ?? 0),
            avgCacheRead: Math.round(r._avg.cacheReadTokens ?? 0),
            totalInput: r._sum.inputTokens ?? 0,
            totalOutput: r._sum.outputTokens ?? 0,
            totalCacheCreation: r._sum.cacheCreationTokens ?? 0,
            totalCacheRead: r._sum.cacheReadTokens ?? 0,
          })),
          cacheByFeature: cacheByFeatureRaw.map((r) => ({
            feature: r.feature,
            entries: r._count.id,
            hits: r._sum.hitCount ?? 0,
          })),
          cacheExpiredCount,
        } satisfies StatsData;
      },
      ["admin-stats"],
      { revalidate: 60, tags: ["admin-stats"] },
    )();
  }

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={tNav("admin")} />
      <AdminNav />
      <PageMain>
        {tab === "users" && <UserManager users={managedUsers} currentUserId={session.user.id} />}

        {tab === "stats" && statsData && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <Card>
                <CardContent className="pt-5 pb-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{tAdmin("aiCalls.totalUsers")}</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{statsData.totalUsers}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5 pb-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{tReport("totalItems")}</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{statsData.totalAssets}</p>
                </CardContent>
              </Card>
            </div>

            <AiCallAnalysisCard
              callsByFeature={statsData.callsByFeature}
              totalUsers={statsData.totalUsers}
              identifyPricing={getModelPricing(appSettings!.identifyModel)}
              rrpPricing={getModelPricing(appSettings!.rrpModel)}
            />
            <CacheCard
              cacheByFeature={statsData.cacheByFeature}
              expiredCount={statsData.cacheExpiredCount}
              callsByFeature={statsData.callsByFeature}
              identifyPricing={getModelPricing(appSettings!.identifyModel)}
              rrpPricing={getModelPricing(appSettings!.rrpModel)}
            />

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart2 className="w-4 h-4" /> {tUsage("title")}
                </CardTitle>
                <CardDescription>{tUsage("description")}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 text-start">
                        <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400">{tSettings("stats.colUser")}</th>
                        <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end">{tNav2("assets")}</th>
                        <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end">{tSettings("stats.colTokensMonth")}</th>
                        <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400 text-end hidden md:table-cell">{tSettings("stats.colTokens")}</th>
                        <th className="px-4 py-2.5 font-medium text-gray-500 dark:text-gray-400">{tSettings("stats.colLastActive")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statsData.users.map((u, i) => (
                        <tr key={u.id} className={`border-b border-gray-100 dark:border-gray-800 ${i % 2 === 0 ? "" : "bg-gray-50 dark:bg-gray-800/40"}`}>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-gray-900 dark:text-white truncate max-w-[180px]">
                              {u.name ?? "—"}
                              {u.isAdmin && <span className="ms-1.5 inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 align-middle uppercase">{tAdmin("users.adminBadge")}</span>}
                            </p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[180px]">{u.username}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 md:hidden">
                              {tUsage("tokensInOut", { input: fmtTokens(u.inputTokens), output: fmtTokens(u.outputTokens) })}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-end text-gray-700 dark:text-gray-300">{u.assetCount}</td>
                          <td className="px-4 py-2.5 text-end text-gray-700 dark:text-gray-300">{fmtTokens(u.aiUsed)}</td>
                          <td className="px-4 py-2.5 text-end text-xs text-gray-500 dark:text-gray-400 hidden md:table-cell">
                            {fmtTokens(u.inputTokens)} / {fmtTokens(u.outputTokens)}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap"><LocalDate date={u.lastActive} options={{ dateStyle: "medium", timeStyle: "short" }} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {tab === "api" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plug className="w-4 h-4" /> {tSettings("api.title")}
              </CardTitle>
              <CardDescription>{tSettings("api.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ApiStatusTab />
            </CardContent>
          </Card>
        )}

        {tab === "models" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4" /> {tSettings("models.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AiModelsTab />
            </CardContent>
          </Card>
        )}

        {tab === "locations" && (
          <LocationTemplatesTab initialTemplates={locationTemplates} />
        )}

        {tab === "inventories" && <InventoriesTab />}
        {tab === "backup" && <BackupTab />}
      </PageMain>
    </div>
  );
}
