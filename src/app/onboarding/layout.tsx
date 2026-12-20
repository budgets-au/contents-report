import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// A new account signs in with the password its admin set; it chooses its own
// before onboarding (and before anything else — see the dashboard layout).
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true } });
  if (user?.mustChangePassword) redirect("/change-password");
  return <>{children}</>;
}
