import { SessionProvider } from "next-auth/react";
import { auth, signOut } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Shell } from "@/components/layout/shell";
import { prisma } from "@/lib/prisma";
import { dbLabel, getActiveDbName, listDbFiles } from "@/lib/db-config";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { onboardingComplete: true, mustChangePassword: true, _count: { select: { properties: true } } },
  });
  // User has a valid JWT but no DB record — clear the session cookie
  if (!user) { await signOut({ redirectTo: "/login" }); return null; }
  // Signed in with a password an admin set → choose their own first.
  if (user.mustChangePassword) redirect("/change-password");
  // Onboarding also catches accounts with no property of their own (it can't be
  // skipped any more, and the last property can't be deleted).
  if (!user.onboardingComplete || user._count.properties === 0) redirect("/onboarding");

  // Inventory panel at the top of the sidebar: admins can switch/create, others
  // just see which inventory is active. listDbFiles() only stats files.
  const isAdmin = session.user.isAdmin ?? false;
  const inventories = isAdmin ? listDbFiles().map(({ name, label, active }) => ({ name, label, active })) : null;
  const activeDb = getActiveDbName();
  const activeLabel = activeDb ? dbLabel(activeDb) : null;

  return (
    <SessionProvider session={session}>
      <Shell isAdmin={isAdmin} inventories={inventories} activeInventory={activeLabel}>
        {children}
      </Shell>
    </SessionProvider>
  );
}
