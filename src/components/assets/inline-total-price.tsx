"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { formatCurrency } from "@/lib/utils";

export const QUANTITY_CHANGED_EVENT = "asset-quantity-changed";

export function InlineTotalPrice({
  assetId,
  initialQuantity,
  purchasePrice,
  currency,
  locale,
}: {
  assetId: string;
  initialQuantity: number;
  purchasePrice: number;
  currency: string;
  locale: string;
}) {
  const tFields = useTranslations("fields");
  const [quantity, setQuantity] = useState(initialQuantity);

  useEffect(() => {
    function handler(e: Event) {
      const detail = (e as CustomEvent<{ assetId: string; quantity: number }>).detail;
      if (detail.assetId === assetId) setQuantity(detail.quantity);
    }
    window.addEventListener(QUANTITY_CHANGED_EVENT, handler);
    return () => window.removeEventListener(QUANTITY_CHANGED_EVENT, handler);
  }, [assetId]);

  if (quantity <= 1) return null;

  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-gray-500 dark:text-gray-300">{tFields("totalPrice")}</span>
      <span className="font-semibold text-gray-900 dark:text-white">
        {formatCurrency((purchasePrice * quantity).toString(), currency, locale)}
      </span>
    </div>
  );
}
