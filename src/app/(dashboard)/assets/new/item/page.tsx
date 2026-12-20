import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { AssetForm } from "@/components/assets/asset-form";
import type { WorklistPreviewImage } from "@/components/assets/asset-form";
import { getTranslations } from "next-intl/server";
import { getAppSettings } from "@/lib/app-settings";
import { PageMain } from "@/components/layout/page-main";

export default async function NewItemPage({
  searchParams,
}: {
  searchParams: { worklist?: string; location?: string; propertyId?: string; queue?: string };
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const t = await getTranslations("assets");
  const tNav = await getTranslations("nav");


  let worklistImages: WorklistPreviewImage[] = [];
  const prefilledLocation = searchParams.location ?? "";
  const prefilledPropertyId = searchParams.propertyId ?? "";

  let nextWorklistHref: string | undefined;
  const queueParam = searchParams.queue && searchParams.queue.length > 5000 ? undefined : searchParams.queue;
  if (queueParam) {
    const queueIds = queueParam.split(",").filter(Boolean).slice(0, 100);
    // Verify all queued IDs belong to this user up-front
    const ownedPhotos = await prisma.worklistPhoto.findMany({
      where: { id: { in: queueIds }, userId: session.user.id },
      select: { id: true, location: true, propertyId: true },
    });
    type OwnedPhoto = { id: string; location: string | null; propertyId: string | null };
    const ownedMap = new Map<string, OwnedPhoto>(ownedPhotos.map((p: OwnedPhoto) => [p.id, p]));
    // Walk the queue in order and find the first owned ID
    const ownedQueue = queueIds.filter((id) => ownedMap.has(id));
    const [nextId, ...rest] = ownedQueue;
    if (nextId) {
      const nextPhoto = ownedMap.get(nextId);
      if (nextPhoto) {
        const p = new URLSearchParams({ worklist: nextId });
        if (nextPhoto.location) p.set("location", nextPhoto.location);
        if (nextPhoto.propertyId) p.set("propertyId", nextPhoto.propertyId);
        if (rest.length > 0) p.set("queue", rest.join(","));
        nextWorklistHref = `/assets/new/item?${p.toString()}`;
      }
    }
  }

  const [propertiesRaw, userRecord, appSettings] = await Promise.all([
    prisma.property.findMany({
      where: { userId: session.user.id },
      select: { id: true, name: true, isDefault: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true } }),
    getAppSettings(),
  ]);
  const isAdmin = userRecord?.isAdmin ?? false;

  const defaultPropertyId = prefilledPropertyId || (propertiesRaw.find((p: { isDefault: boolean }) => p.isDefault)?.id ?? "");
  const properties = propertiesRaw.map(({ id, name }: { id: string; name: string }) => ({ id, name }));

  if (searchParams.worklist) {
    const ids = searchParams.worklist.split(",").filter(Boolean);
    const photos = await prisma.worklistPhoto.findMany({
      where: { id: { in: ids }, userId: session.user.id },
      orderBy: { createdAt: "asc" },
    });
    worklistImages = photos.map((p: { id: string; url: string; filename: string }) => ({
      worklistId: p.id,
      url: p.url,
      filename: p.filename,
    }));
  }

  return (
    <div className="flex flex-col flex-1">
      <Topbar title={worklistImages.length > 0 ? t("form.addItemFromWorklist") : tNav("addAsset")} />
      <PageMain width="form">
        <AssetForm
          mode="create"
          worklistImages={worklistImages}
          prefilledLocation={prefilledLocation}
          prefilledPropertyId={defaultPropertyId}
          properties={properties}
          nextWorklistHref={nextWorklistHref}
          isAdmin={isAdmin}
          rrpEnabled={appSettings.rrpEnabled}
        />
      </PageMain>
    </div>
  );
}
