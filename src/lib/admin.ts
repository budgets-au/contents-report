import { prisma } from "@/lib/prisma";

/** Returns true if the user has the isAdmin flag set. */
export async function isAdminUser(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  return user?.isAdmin === true;
}
