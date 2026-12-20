import { Shield } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// "Contents Report" (product), "Anthropic" and "Claude" are names and stay as is.
export function AboutTab() {
  const t = useTranslations("settings.about");
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-base">Contents Report</CardTitle>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("tagline")}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">v{process.env.NEXT_PUBLIC_APP_VERSION ?? "—"}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0 text-sm text-gray-600 dark:text-gray-400 space-y-2">
          <p>{t("p1")}</p>
          <p>{t("p2")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
