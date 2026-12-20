import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveDbName } from "@/lib/db-config";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // No inventory yet → first-run setup.
  if (!getActiveDbName()) redirect("/setup");
  // Only a session that is valid for the active inventory skips the form
  // (middleware doesn't redirect /login, so stale cookies can't loop).
  const session = await auth();
  if (session?.user?.id) redirect("/assets");

  return (
    <Suspense fallback={<div className="min-h-screen bg-white dark:bg-gray-950" />}>
      <LoginForm />
    </Suspense>
  );
}
