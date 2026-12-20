import { WifiOff } from "lucide-react";
import { getTranslations } from "next-intl/server";

export default async function OfflinePage() {
  const t = await getTranslations("app.offline");
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center bg-gray-50 dark:bg-gray-950">
      <div className="w-16 h-16 bg-blue-50 dark:bg-blue-950 rounded-full flex items-center justify-center mb-4">
        <WifiOff className="w-7 h-7 text-blue-500 dark:text-blue-400" />
      </div>
      <h1 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">{t("title")}</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs">{t("body")}</p>
    </div>
  );
}
