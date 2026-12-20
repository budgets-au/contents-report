import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { getAuditAccess } from "@/lib/audits";
import { revalidateTag } from "next/cache";
import { userAuditsTag } from "@/lib/cache";

export const dynamic = "force-dynamic";

// Tick / untick an item present in the room.
export async function PATCH(req: Request, { params }: { params: { id: string; itemId: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`patch-audit-item:${resolved.callerId}`, 2000, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const access = await getAuditAccess(params.id, resolved.userId);
  if (!access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!access.canEdit) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (access.audit.status !== "IN_PROGRESS") return NextResponse.json({ error: "This audit is completed." }, { status: 400 });

  const { checked } = await req.json().catch(() => ({}));
  if (typeof checked !== "boolean") return NextResponse.json({ error: "checked (boolean) required." }, { status: 400 });

  const item = await prisma.roomAuditItem.findFirst({ where: { id: params.itemId, auditId: params.id }, select: { id: true } });
  if (!item) return NextResponse.json({ error: "Item not found." }, { status: 404 });

  await prisma.roomAuditItem.update({
    where: { id: params.itemId },
    data: { checked, checkedAt: checked ? new Date() : null },
  });
  revalidateTag(userAuditsTag(access.audit.accountId));
  return NextResponse.json({ ok: true });
}
