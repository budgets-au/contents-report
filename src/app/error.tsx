"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("app.error");
  const tCommon = useTranslations("common");
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center p-8 bg-gray-50 dark:bg-gray-950">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{tCommon("somethingWentWrong")}</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400">{t("body")}</p>
<button
        onClick={reset}
        className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
      >
        {t("retry")}
      </button>
    </div>
  );
}
