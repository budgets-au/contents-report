import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { QrPrintPage } from "./qr-print-page";

export default async function Page({ params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const asset = await prisma.asset.findUnique({
    where: { id: params.id },
    select: { name: true, userId: true },
  });
  if (!asset || asset.userId !== session.user.id) notFound();

  return <QrPrintPage assetId={params.id} assetName={asset.name} />;
}
