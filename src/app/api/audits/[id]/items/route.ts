import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { getAuditAccess } from "@/lib/audits";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { revalidateTag } from "next/cache";
import { userAuditsTag, userAssetsTag } from "@/lib/cache";

export const dynamic = "force-dynamic";

// Add a newly-found item: create a real Asset in the audit's property+room,
// then a checked audit item for it. Optional photo via the staging flow.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`audit-additem:${resolved.userId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const access = await getAuditAccess(params.id, resolved.userId);
  if (!access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!access.canEdit) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (access.audit.status !== "IN_PROGRESS") return NextResponse.json({ error: "This audit is completed." }, { status: 400 });

  const { name, stagedImages } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !name.trim()) return NextResponse.json({ error: "Item name is required." }, { status: 400 });
  if (name.length > 200) return NextResponse.json({ error: "Name too long." }, { status: 400 });

  // Only accept staged files under the caller's own staging dir (path-traversal guard).
  const stagingPrefix = `/uploads/staging/${resolved.userId}/`;
  const validStaged = Array.isArray(stagedImages)
    ? (stagedImages as { url?: string; size?: number }[]).filter(
        (img) => img && typeof img.url === "string" && img.url.startsWith(stagingPrefix) && !img.url.includes(".."),
      )
    : [];

  const result = await prisma.$transaction(async (tx) => {
    const asset = await tx.asset.create({
      data: {
        userId: access.audit.accountId, // owned by the property owner
        name: name.trim(),
        location: access.audit.location,
        propertyId: access.audit.propertyId,
      },
      select: { id: true, name: true },
    });
    if (validStaged.length > 0) {
      await tx.assetImage.createMany({
        data: validStaged.map((img, i) => ({
          assetId: asset.id,
          filename: (img.url as string).split("/").pop() ?? "image",
          url: img.url as string,
          size: typeof img.size === "number" ? img.size : 0,
          altText: asset.name,
          isPrimary: i === 0,
        })),
      });
    }
    const item = await tx.roomAuditItem.create({
      data: { auditId: params.id, assetId: asset.id, checked: true, checkedAt: new Date() },
      select: { id: true },
    });
    return { asset, itemId: item.id };
  });

  await writeAuditLog({
    accountId: access.audit.accountId,
    actorId: resolved.callerId,
    action: "asset.created",
    resourceId: result.asset.id,
    meta: { name: result.asset.name, via: "room-audit" },
  });
  revalidateTag(userAssetsTag(access.audit.accountId));
  if (resolved.userId !== access.audit.accountId) revalidateTag(userAssetsTag(resolved.userId));
  revalidateTag(userAuditsTag(access.audit.accountId));

  return NextResponse.json({ ok: true, itemId: result.itemId, assetId: result.asset.id, name: result.asset.name }, { status: 201 });
}
