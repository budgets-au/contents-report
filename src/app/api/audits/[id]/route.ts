import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { resolveSession } from "@/lib/share-context";
import { getAuditAccess } from "@/lib/audits";
import { revalidateTag } from "next/cache";
import { userAuditsTag } from "@/lib/cache";

export const dynamic = "force-dynamic";

// Complete / annotate a room audit.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`patch-audit:${resolved.callerId}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const access = await getAuditAccess(params.id, resolved.userId);
  if (!access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!access.canEdit) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const data: { status?: string; completedAt?: Date | null; note?: string | null } = {};

  if (body.status !== undefined) {
    if (body.status !== "COMPLETED" && body.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    data.status = body.status;
    data.completedAt = body.status === "COMPLETED" ? new Date() : null;
  }
  if (body.note !== undefined) {
    if (body.note !== null && (typeof body.note !== "string" || body.note.length > 2000)) {
      return NextResponse.json({ error: "Note too long." }, { status: 400 });
    }
    data.note = body.note ? String(body.note).trim() : null;
  }
  if (Object.keys(data).length === 0) return NextResponse.json({ error: "Nothing to update." }, { status: 400 });

  await prisma.roomAudit.update({ where: { id: params.id }, data });
  revalidateTag(userAuditsTag(access.audit.accountId));
  return NextResponse.json({ ok: true });
}

// Abandon / delete an audit (owner, or the EDIT sharee who ran it).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`delete-audit:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const access = await getAuditAccess(params.id, resolved.userId);
  if (!access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Owner can always delete; an EDIT sharee only audits they ran. VIEW never.
  const isOwner = access.role === "OWNER";
  if (!isOwner && (!access.canEdit || access.audit.performedById !== resolved.callerId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.roomAudit.delete({ where: { id: params.id } });
  revalidateTag(userAuditsTag(access.audit.accountId));
  return NextResponse.json({ ok: true });
}
