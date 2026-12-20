"use client";

import { Building2, MapPin, Layers, Activity, Hash } from "lucide-react";
import { useTranslations } from "next-intl";
import { tagColor } from "@/lib/tag-colors";

// Read-only counterpart of the tag editor + inline pickers on the item page,
// shown to accounts with VIEW access to a shared property.
export function ReadOnlyAssetFields({
  tags,
  propertyName,
  location,
  category,
  condition,
  quantity,
}: {
  tags: string[];
  propertyName: string | null;
  location: string | null;
  category: string;
  condition: string;
  quantity: number;
}) {
  const t = useTranslations("assets");
  const tCommon = useTranslations("common");
  const tFields = useTranslations("fields");
  const notSet = <span className="text-gray-400 dark:text-gray-500 font-normal">{tCommon("notSet")}</span>;
  const rows: { icon: typeof MapPin; label: string; value: React.ReactNode }[] = [
    { icon: Building2, label: tFields("location"), value: propertyName ?? notSet },
    { icon: MapPin, label: tFields("room"), value: location ?? notSet },
    { icon: Layers, label: tFields("category"), value: category },
    { icon: Activity, label: tFields("condition"), value: ["NEW", "EXCELLENT", "GOOD", "FAIR", "POOR"].includes(condition) ? tFields(`conditions.${condition as "NEW"}`) : condition },
    { icon: Hash, label: t("detail.quantity"), value: quantity },
  ];

  return (
    <>
      <div>
        <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2.5">{tFields("tags")}</p>
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="rounded-md px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-800" style={{ color: tagColor(tag) }}>
                {tag}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 dark:text-gray-500">—</p>
        )}
      </div>
      <div className="border-t border-gray-100 dark:border-gray-700/60" />
      <div className="space-y-3">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-2 text-sm">
            <Icon className="w-4 h-4 text-gray-400 shrink-0" />
            <span className="text-gray-500 dark:text-gray-300">{label}</span>
            <span className="ms-auto font-medium text-gray-900 dark:text-white truncate">{value}</span>
          </div>
        ))}
      </div>
    </>
  );
}
