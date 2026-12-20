import { redirect } from "next/navigation";
import { getActiveDbName } from "@/lib/db-config";
import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (getActiveDbName()) redirect("/login");
  return <SetupForm />;
}
