import Link from "next/link";
import { Shield } from "lucide-react";
import { useTranslations } from "next-intl";

const TRUST_LINES = ["01", "02", "03"] as const;

// "Contents Report" is the product name and stays as is.
export function AuthShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("app.authShell");
  return (
    <div className="min-h-screen flex">
      {/* Left panel — brand */}
      <div className="hidden lg:flex lg:w-[420px] xl:w-[480px] flex-shrink-0 flex-col bg-[#1e2d40] text-white px-12 py-14">
        <Link href="/" className="flex items-center gap-2.5 mb-auto">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span className="text-base font-semibold tracking-tight">Contents Report</span>
        </Link>

        <div className="mb-auto pt-16">
          <p className="text-xs font-semibold text-[#7a9bb5] tracking-widest uppercase mb-6">
            {t("eyebrow")}
          </p>
          <h2 className="font-display text-3xl xl:text-4xl font-semibold leading-[1.15] text-white mb-10">
            {t("headline1")}
            <br />
            <span className="text-blue-400">{t("headline2")}</span>
          </h2>

          <div className="space-y-6">
            {TRUST_LINES.map((num) => (
              <div key={num} className="flex items-start gap-4">
                <span className="text-xs font-semibold text-[#7a9bb5] tracking-widest mt-0.5 w-5 flex-shrink-0">
                  {num}
                </span>
                <p className="text-sm text-[#a8c3d8] leading-relaxed">{t(`trust${num}`)}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-[#4a6580] mt-auto">
          &copy; {new Date().getFullYear()} Contents Report
        </p>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col bg-white dark:bg-gray-950">
        {/* Mobile-only header */}
        <div className="lg:hidden flex items-center gap-2.5 px-6 py-5 border-b border-stone-200 dark:border-gray-800">
          <div className="w-7 h-7 bg-[#1e2d40] rounded-lg flex items-center justify-center">
            <Shield className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-sm font-semibold text-stone-900 dark:text-white">Contents Report</span>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 py-10 lg:px-16">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}
