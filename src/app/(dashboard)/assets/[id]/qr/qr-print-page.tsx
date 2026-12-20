"use client";

import { useState, useEffect } from "react";
import QRCodeSVG from "react-qr-code";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { ActionBar, ActionBarButton } from "@/components/ui/action-bar";
import { PrintAction } from "@/components/ui/common-actions";

export function QrPrintPage({ assetId, assetName }: { assetId: string; assetName: string }) {
  const [qrValue, setQrValue] = useState("");
  const tActions = useTranslations("actions");
  const t = useTranslations("assets.qr");

  useEffect(() => {
    setQrValue(`${window.location.origin}/assets/${assetId}`);
  }, [assetId]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 bg-white">
      {/* Force 20mm print size for the QR SVG */}
      <style>{`@media print { .qr-label-wrapper svg { width: 20mm !important; height: 20mm !important; } }`}</style>

      <div className="flex flex-col items-center gap-4">
        <p className="text-sm text-gray-400 print:hidden">{t("printHint")}</p>
        {qrValue && (
          <div className="qr-label-wrapper bg-white p-4 border border-gray-200 rounded-xl print:border-0 print:rounded-none print:p-0">
            <QRCodeSVG value={qrValue} size={300} />
          </div>
        )}
        <p className="text-xl font-bold text-gray-900 text-center print:text-[10pt] print:mt-1">{assetName}</p>
        <p className="text-xs text-gray-400 font-mono text-center break-all max-w-xs print:hidden">{qrValue}</p>
      </div>

      <ActionBar label={tActions("toolbar")}>
        <ActionBarButton icon={ArrowLeft} label={tActions("back")} title={tActions("back")} href={`/assets/${assetId}`} />
        <PrintAction />
      </ActionBar>
    </main>
  );
}
