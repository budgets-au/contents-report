"use client";

import { ArrowUp, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { ActionBarButton } from "@/components/ui/action-bar";

/** ActionBar button that prints the page (or saves it as PDF). */
export function PrintAction({ primary = true }: { primary?: boolean }) {
  const t = useTranslations("actions");
  const tReport = useTranslations("report");
  return (
    <ActionBarButton
      tone={primary ? "primary" : "default"}
      icon={Printer}
      label={t("print")}
      title={tReport("printSavePdf")}
      onClick={() => window.print()}
    />
  );
}

/** ActionBar button that scrolls back to the top of the page. */
export function ScrollTopAction() {
  const t = useTranslations("actions");
  return <ActionBarButton icon={ArrowUp} label={t("top")} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />;
}
