import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { isValidLocale, negotiateLocale, type SupportedLocale } from "@/lib/i18n";

export default getRequestConfig(async () => {
  // A chosen language (cookie) wins; first-time visitors get their browser's.
  const raw = cookies().get("locale")?.value;
  const locale: SupportedLocale =
    raw && isValidLocale(raw) ? raw : negotiateLocale(headers().get("accept-language")) ?? "en";

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
