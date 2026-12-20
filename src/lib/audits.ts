import { prisma } from "@/lib/prisma";
import { propertyRole } from "@/lib/property-access";

/**
 * Load a room audit and the caller's role on its property.
 * Returns null if the audit doesn't exist or the caller has no access.
 * `canEdit` is true for OWNER/EDIT (run/tick/add); view-only otherwise.
 */
export async function getAuditAccess(auditId: string, userId: string) {
  const audit = await prisma.roomAudit.findUnique({
    where: { id: auditId },
    select: { id: true, propertyId: true, accountId: true, location: true, status: true, performedById: true },
  });
  if (!audit) return null;
  const role = await propertyRole(audit.propertyId, userId);
  if (!role) return null;
  return { audit, role, canEdit: role === "OWNER" || role === "EDIT" };
}
