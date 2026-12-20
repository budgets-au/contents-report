import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

// Shown after signing in with a password an admin set (new account or reset):
// the person picks their own before using the app.
export default async function ChangePasswordPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true, mustChangePassword: true },
  });
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect("/assets");
  return <ChangePasswordForm username={user.username} />;
}
