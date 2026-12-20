import { prisma } from "@/lib/prisma";

/** Deletes a user and all their data. */
export async function deleteUserAndData(userId: string) {
  await prisma.user.delete({ where: { id: userId } });
}
