import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import { AssetForm } from "@/components/assets/asset-form";
import { ReceiptGallery } from "@/components/assets/receipt-gallery";
import { getAppSettings } from "@/lib/app-settings";
import { canEditProperty } from "@/lib/property-access";
import { PageMain } from "@/components/layout/page-main";

export default async function EditAssetPage({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [asset, properties, userRecord, appSettings] = await Promise.all([
    prisma.asset.findUnique({
      where: { id: params.id },
      include: { images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] }, documents: true },
    }),
    prisma.property.findMany({
      where: { OR: [{ userId: session.user.id }, { shares: { some: { userId: session.user.id, role: "EDIT" } } }] },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true } }),
    getAppSettings(),
  ]);

  if (!asset) notFound();
  if (asset.userId !== session.user.id && !(asset.propertyId && (await canEditProperty(asset.propertyId, session.user.id)))) notFound();
  const isAdmin = userRecord?.isAdmin ?? false;


  // Build return URL: back to detail view with list context preserved
  const ctxParams = new URLSearchParams();
  if (searchParams.search)   ctxParams.set("search", searchParams.search);
  if (searchParams.category) ctxParams.set("category", searchParams.category);
  if (searchParams.tag)      ctxParams.set("tag", searchParams.tag);
  if (searchParams.sort)     ctxParams.set("sort", searchParams.sort);
  const ctxSuffix = ctxParams.size > 0 ? `?${ctxParams.toString()}` : "";
  const returnTo = `/assets/${asset.id}${ctxSuffix}`;

  return (
    <div className="flex flex-col flex-1">
      <Topbar />
      <PageMain width="form" className="space-y-8">
        <AssetForm asset={asset} mode="edit" properties={properties} returnTo={returnTo} isAdmin={isAdmin} rrpEnabled={appSettings.rrpEnabled} />
        <ReceiptGallery assetId={asset.id} initialDocuments={asset.documents} showDelete />
      </PageMain>
    </div>
  );
}
