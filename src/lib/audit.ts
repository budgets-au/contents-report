import { prisma } from "@/lib/prisma";

export async function writeAuditLog(params: {
  accountId: string;
  actorId: string;
  action: string;
  resourceId?: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        accountId: params.accountId,
        actorId: params.actorId,
        action: params.action,
        resourceId: params.resourceId ?? null,
        meta: params.meta ? JSON.parse(JSON.stringify(params.meta)) : undefined,
      },
    });
  } catch (err) {
    console.error("[audit] writeAuditLog failed:", err);
  }
}
