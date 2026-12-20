import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { GuideTab } from "@/components/settings/guide-tab";
import { ActionBar } from "@/components/ui/action-bar";
import { ScrollTopAction } from "@/components/ui/common-actions";
import { getTranslations } from "next-intl/server";
import { PageMain } from "@/components/layout/page-main";

export default async function GuidePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const t = await getTranslations("nav");
  const tActions = await getTranslations("actions");

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={t("guide")} />
      <PageMain>
        <GuideTab />
      </PageMain>
      <ActionBar label={tActions("toolbar")}>
        <ScrollTopAction />
      </ActionBar>
    </div>
  );
}
