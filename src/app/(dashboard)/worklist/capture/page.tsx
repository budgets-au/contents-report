import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { CaptureForm } from "@/components/worklist/capture-form";
import { getTranslations } from "next-intl/server";
import { PageMain } from "@/components/layout/page-main";

export default async function CapturePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const t = await getTranslations("worklist");
  const propertiesRaw = await prisma.property.findMany({
    where: { userId: session.user.id },
    select: { id: true, name: true, isDefault: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

  const defaultPropertyId = propertiesRaw.find((p: { isDefault: boolean }) => p.isDefault)?.id;
  const properties = propertiesRaw.map(({ id, name }: { id: string; name: string }) => ({ id, name }));

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={t("capturePhotos")} />
      <PageMain>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          {t("capture.pageDescription")}
        </p>
        <CaptureForm properties={properties} defaultPropertyId={defaultPropertyId} />
      </PageMain>
    </div>
  );
}
