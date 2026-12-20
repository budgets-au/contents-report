import { auth } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tag, Building2, Users, SlidersHorizontal } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { CategoryEditor } from "@/components/settings/category-editor";
import { TagSettings } from "@/components/settings/tag-settings";
import { PropertiesClient } from "@/components/properties/properties-client";
import { SettingsNav } from "@/components/settings/settings-nav";
import { AccountEditor } from "@/components/settings/account-editor";
import { DataTab } from "@/components/settings/data-tab";
import { ActivityTab } from "@/components/settings/activity-tab";
import { PreferencesTab } from "@/components/settings/preferences-tab";
import { AboutTab } from "@/components/settings/about-tab";
import { getAppSettings } from "@/lib/app-settings";
import { PageMain } from "@/components/layout/page-main";

const VALID_TABS = ["account", "properties", "categories", "tags", "data", "activity", "preferences", "about"] as const;
type Tab = (typeof VALID_TABS)[number];

interface SettingsPageProps {
  searchParams: { tab?: string };
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const tSettings = await getTranslations("settings");
  const tNav = await getTranslations("nav");

  const rawTab = searchParams.tab ?? "account";
  const tab: Tab = (VALID_TABS as readonly string[]).includes(rawTab) ? (rawTab as Tab) : "account";

  // Fetch only what the active tab needs
  const user = tab === "account"
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { name: true, password: true, currency: true, language: true },
      })
    : null;

  const appSettings = tab === "preferences" ? await getAppSettings() : null;

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={tNav("settings")} />
      <SettingsNav />
      <PageMain>
        {tab === "account" && (
          <AccountTab
            name={user?.name ?? null}
            username={session.user.username}
            hasPassword={!!user?.password}
            currency={user?.currency ?? "AUD"}
            language={user?.language ?? "en"}
            t={tSettings}
          />
        )}
        {tab === "properties" && <PropertiesTab userId={session.user.id} t={tSettings} />}
        {tab === "categories" && <CategoriesTab t={tSettings} />}
        {tab === "tags" && <TagsTab t={tSettings} />}
        {tab === "data" && <DataTab />}
        {tab === "activity" && <ActivityCard userId={session.user.id} t={tSettings} />}
        {tab === "preferences" && <PreferencesCard t={tSettings} rrpEnabled={appSettings?.rrpEnabled ?? true} />}
        {tab === "about" && <AboutTab />}
      </PageMain>
    </div>
  );
}

// ─── Tab content ────────────────────────────────────────────────────────────

function AccountTab({ name, username, hasPassword, currency, language, t }: { name: string | null; username: string; hasPassword: boolean; currency: string; language: string; t: Awaited<ReturnType<typeof getTranslations<"settings">>> }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("account.title")}</CardTitle>
          <CardDescription>{t("account.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <AccountEditor initialName={name} initialUsername={username} hasPassword={hasPassword} initialCurrency={currency} initialLanguage={language} />
        </CardContent>
      </Card>
    </div>
  );
}

async function PropertiesTab({ userId, t }: { userId: string; t: Awaited<ReturnType<typeof getTranslations<"settings">>> }) {
  const tProperties = await getTranslations("properties");
  const [properties, sharedWithMe] = await Promise.all([
    prisma.property.findMany({
      where: { userId },
      include: { _count: { select: { assets: true } } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
    prisma.propertyShare.findMany({
      where: { userId },
      select: {
        role: true,
        property: { select: { id: true, name: true, user: { select: { name: true, username: true } }, _count: { select: { assets: true } } } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-4 h-4" /> {t("properties.title")}
          </CardTitle>
          <CardDescription>{t("properties.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <PropertiesClient initialProperties={properties} />
        </CardContent>
      </Card>

      {sharedWithMe.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-4 h-4" /> {t("sharedWithMe.title")}
            </CardTitle>
            <CardDescription>{t("sharedWithMe.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {sharedWithMe.map((s) => (
              <Link
                key={s.property.id}
                href={`/assets?property=${s.property.id}`}
                className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{s.property.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {t("sharedWithMe.from", { owner: s.property.user.name ?? s.property.user.username, count: s.property._count.assets })}
                  </p>
                </div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${s.role === "EDIT" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}>
                  {s.role === "EDIT" ? tProperties("sharing.roleEdit") : tProperties("sharing.roleView")}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}


function CategoriesTab({ t }: { t: Awaited<ReturnType<typeof getTranslations<"settings">>> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="w-4 h-4" /> {t("categories.title")}
        </CardTitle>
        <CardDescription>{t("categories.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <CategoryEditor />
      </CardContent>
    </Card>
  );
}

function TagsTab({ t }: { t: Awaited<ReturnType<typeof getTranslations<"settings">>> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="w-4 h-4" /> {t("tags.title")}
        </CardTitle>
        <CardDescription>{t("tags.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <TagSettings />
      </CardContent>
    </Card>
  );
}

async function ActivityCard({ userId, t }: { userId: string; t: Awaited<ReturnType<typeof getTranslations<"settings">>> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-4 h-4" /> {t("activity.title")}
        </CardTitle>
        <CardDescription>{t("activity.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ActivityTab userId={userId} />
      </CardContent>
    </Card>
  );
}

function PreferencesCard({ t, rrpEnabled }: { t: Awaited<ReturnType<typeof getTranslations<"settings">>>; rrpEnabled: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4" /> {t("preferences.title")}
        </CardTitle>
        <CardDescription>{t("preferences.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <PreferencesTab rrpEnabled={rrpEnabled} />
      </CardContent>
    </Card>
  );
}

