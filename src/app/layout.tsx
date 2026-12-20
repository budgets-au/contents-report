import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { isRtlLocale } from "@/lib/i18n";
import { ThemeProvider } from "@/components/theme-provider";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { SwRegister } from "@/components/sw-register";
import { Toaster } from "@/components/ui/toast";

// Fonts are bundled (SIL OFL, licences alongside) so builds and the app never
// need to reach Google Fonts — works offline / in restricted build networks.
const dmSans = localFont({
  src: "./fonts/DMSans-latin-wght.woff2",
  weight: "100 1000",
  variable: "--font-sans",
  display: "swap",
});

const lora = localFont({
  src: "./fonts/Lora-latin-wght.woff2",
  weight: "400 700",
  variable: "--font-display",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app.meta");
  return {
  title: t("title"),
  description: t("description"),
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Contents Report",
  },
  icons: {
    // Listed explicitly: setting metadata.icons stops Next adding app/icon.svg
    // itself (app/favicon.ico is still added automatically).
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/icon-192.png",
  },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} dir={isRtlLocale(locale) ? "rtl" : "ltr"} suppressHydrationWarning>
      <head>
        {/* Synchronous theme init — must run before first paint to prevent dark-mode flash */}
        <script dangerouslySetInnerHTML={{ __html:
          `(function(){try{var t=localStorage.getItem('theme')||'system';` +
          `if(t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches))` +
          `document.documentElement.classList.add('dark')}catch(e){}})();`
        }} />
      </head>
      <body className={`${dmSans.variable} ${lora.variable} font-sans antialiased`}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider>{children}</ThemeProvider>
          {/* Inside the provider: the toast close button is translated. */}
          <Toaster />
        </NextIntlClientProvider>
        <SwRegister />
      </body>
    </html>
  );
}
