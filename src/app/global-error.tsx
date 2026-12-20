"use client";

import { useEffect } from "react";

// Rendered when the root layout itself fails, outside the i18n provider, so the
// three strings are inlined per language and picked from the browser language.
const TEXT: Record<string, [title: string, body: string, retry: string]> = {
  en: ["Something went wrong", "An unexpected error occurred. Please try again.", "Try again"],
  zh: ["出了点问题", "发生了意外错误。请重试。", "重试"],
  es: ["Algo salió mal", "Se produjo un error inesperado. Inténtalo de nuevo.", "Reintentar"],
  ar: ["حدث خطأ ما", "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.", "إعادة المحاولة"],
  hi: ["कुछ गलत हो गया", "एक अप्रत्याशित त्रुटि हुई। कृपया फिर से कोशिश करें।", "फिर से कोशिश करें"],
  fr: ["Une erreur s’est produite", "Une erreur inattendue s’est produite. Veuillez réessayer.", "Réessayer"],
  "pt-BR": ["Algo deu errado", "Ocorreu um erro inesperado. Tente novamente.", "Tentar novamente"],
  ja: ["問題が発生しました", "予期しないエラーが発生しました。もう一度お試しください。", "再試行"],
};

function pick(): { lang: string; text: [string, string, string] } {
  const wanted = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : [];
  for (const tag of wanted) {
    if (TEXT[tag]) return { lang: tag, text: TEXT[tag] };
    const base = tag.split("-")[0];
    const match = Object.keys(TEXT).find((k) => k.split("-")[0] === base);
    if (match) return { lang: match, text: TEXT[match] };
  }
  return { lang: "en", text: TEXT.en };
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const { lang, text: [title, body, retry] } = pick();
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body>
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center p-8 bg-gray-50">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500">{body}</p>
          <button
            onClick={reset}
            className="text-sm text-blue-600 hover:underline"
          >
            {retry}
          </button>
        </div>
      </body>
    </html>
  );
}
