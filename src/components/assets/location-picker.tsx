"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslations } from "next-intl";

type Location = { id: string; name: string };

interface LocationPickerProps {
  value: string;
  onChange: (value: string) => void;
  propertyId?: string;
}

export function LocationPicker({ value, onChange, propertyId }: LocationPickerProps) {
  const t = useTranslations("assets");
  const tFields = useTranslations("fields");
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!propertyId) {
      setLocations([]);
      return;
    }
    setLoading(true);
    fetch(`/api/locations?propertyId=${encodeURIComponent(propertyId)}`)
      .then((r) => r.json())
      .then((data) => setLocations(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }, [propertyId]);

  if (!propertyId) return null;

  if (loading) {
    return <div className="h-12 flex items-center px-3"><Loader2 className="w-4 h-4 animate-spin text-gray-400" /></div>;
  }

  if (locations.length === 0) {
    return (
      <div className="flex items-center gap-2 h-10 px-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 text-sm">
        <span className="text-amber-700 dark:text-amber-300">{t("picker.noRooms")}</span>
        <Link
          href="/settings?tab=properties"
          className="font-medium text-amber-800 dark:text-amber-200 underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-100 whitespace-nowrap"
        >
          {t("picker.addRooms")}
        </Link>
      </div>
    );
  }

  return (
    <Select value={value || "__none__"} onValueChange={(v) => onChange(v === "__none__" ? "" : v)}>
      <SelectTrigger className="h-10">
        <SelectValue placeholder={t("picker.selectRoom")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none__">{tFields("noRoom")}</SelectItem>
        {locations.map((l) => (
          <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>
        ))}
        {value && !locations.find((l) => l.name === value) && (
          <SelectItem value={value}>{value}</SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
