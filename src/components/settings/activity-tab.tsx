import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { PlusCircle, Pencil, Trash2, Layers, ArrowRight } from "lucide-react";
import { fieldKeyForLabel, type FieldChange, type AssetChanges } from "@/lib/asset-diff";
import { getLocale, getTranslations } from "next-intl/server";

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

function formatDate(date: Date, locale: string) {
  return date.toLocaleString(locale, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function ChangeRow({ label, change }: { label: string; change: FieldChange }) {
  return (
    <div className="flex items-start gap-1.5 text-xs">
      <span className="text-gray-500 dark:text-gray-400 font-medium w-28 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-gray-500 dark:text-gray-400 line-through break-all">{change.from}</span>
      <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0 mt-0.5 rtl:rotate-180" />
      <span className="text-gray-900 dark:text-gray-100 font-medium break-all">{change.to}</span>
    </div>
  );
}

function SnapshotGrid({ snapshot }: { snapshot: Record<string, string> }) {
  const entries = Object.entries(snapshot);
  if (!entries.length) return null;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs mt-1">
      {entries.map(([label, value]) => (
        <div key={label} className="flex gap-1.5 min-w-0">
          <span className="text-gray-400 dark:text-gray-500 flex-shrink-0">{label}:</span>
          <span className="text-gray-700 dark:text-gray-300 truncate">{value}</span>
        </div>
      ))}
    </div>
  );
}

interface ActivityTabProps {
  userId: string;
}

export async function ActivityTab({ userId }: ActivityTabProps) {
  const t = await getTranslations("settings");
  const tAdmin = await getTranslations("admin");
  const tCommon = await getTranslations("common");
  const locale = await getLocale();

  const ACTION_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
    "asset.created":       { label: t("activity.actionCreated"),      icon: PlusCircle, color: "text-green-600 dark:text-green-400" },
    "asset.updated":       { label: t("activity.actionUpdated"),      icon: Pencil,     color: "text-blue-600 dark:text-blue-400"   },
    "asset.deleted":       { label: t("activity.actionDeleted"),      icon: Trash2,     color: "text-red-600 dark:text-red-400"     },
    "asset.batch_updated": { label: t("activity.actionBatchUpdated"), icon: Layers,     color: "text-blue-600 dark:text-blue-400"   },
    "asset.batch_deleted": { label: t("activity.actionBatchDeleted"), icon: Trash2,     color: "text-red-600 dark:text-red-400"     },
  };

  const DEFAULT_CFG = { label: t("activity.actionDefault"), icon: Pencil, color: "text-gray-500 dark:text-gray-400" };

  // Stored change records are keyed by field (older ones by English label).
  const tFields = await getTranslations("fields");
  // Asset field keys → message keys: the "location" field is the room, "propertyName" the location.
  const MESSAGE_KEY = { location: "room", propertyName: "location" } as const;
  const fieldLabel = (stored: string) => {
    const key = fieldKeyForLabel(stored);
    if (!key) return stored;
    return tFields(key in MESSAGE_KEY ? MESSAGE_KEY[key as keyof typeof MESSAGE_KEY] : (key as Exclude<typeof key, keyof typeof MESSAGE_KEY>));
  };
  const CONDITIONS = ["NEW", "EXCELLENT", "GOOD", "FAIR", "POOR"] as const;
  const fieldValue = (stored: string, value: string) =>
    fieldKeyForLabel(stored) === "condition" && (CONDITIONS as readonly string[]).includes(value)
      ? tFields(`conditions.${value as (typeof CONDITIONS)[number]}`)
      : value;

  function timeAgo(date: Date): string {
    const s = Math.floor((Date.now() - date.getTime()) / 1000);
    if (s < 60) return t("activity.justNow");
    const m = Math.floor(s / 60);
    if (m < 60) return t("activity.minutesAgo", { m });
    const h = Math.floor(m / 60);
    if (h < 24) return t("activity.hoursAgo", { h });
    const d = Math.floor(h / 24);
    if (d < 7) return t("activity.daysAgo", { d });
    return date.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });
  }

  const [logs, aiLogs] = await Promise.all([
    prisma.auditLog.findMany({
      where: { accountId: userId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        action: true,
        resourceId: true,
        meta: true,
        createdAt: true,
        actor: { select: { id: true, name: true, username: true } },
      },
    }),
    prisma.aiUsageLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, feature: true, inputTokens: true, outputTokens: true, cacheCreationTokens: true, cacheReadTokens: true, model: true, createdAt: true },
    }),
  ]);

  if (logs.length === 0 && aiLogs.length === 0) {
    return (
      <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-8">
        {t("activity.noActivity")}
      </p>
    );
  }

  // Check which asset resourceIds still exist
  const seen: Record<string, true> = {};
  const resourceIds: string[] = [];
  for (const l of logs) {
    if (l.resourceId && !seen[l.resourceId]) { seen[l.resourceId] = true; resourceIds.push(l.resourceId); }
  }
  const existingAssets = resourceIds.length
    ? await prisma.asset.findMany({ where: { id: { in: resourceIds }, userId }, select: { id: true, name: true } })
    : [];
  const existingById = Object.fromEntries(existingAssets.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      {/* AI Token Usage */}
      {aiLogs.length > 0 && (
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">{t("activity.recentAi")}</p>
          <div className="space-y-1.5">
            {aiLogs.map((log) => {
              const total = log.inputTokens + log.outputTokens + log.cacheCreationTokens + log.cacheReadTokens;
              const date = new Date(log.createdAt);
              return (
                <div key={log.id} className="flex items-center justify-between rounded-lg bg-gray-50 dark:bg-gray-900 px-3 py-2.5">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${log.feature === "IDENTIFY" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"}`}>
                    {log.feature === "IDENTIFY" ? tAdmin("features.identify") : t("activity.featurePrice")}
                  </span>
                  <div className="flex items-center gap-4 ms-auto">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{t("activity.tokens", { amount: fmtTokens(total) })}</span>
                    <time className="text-xs text-gray-400 dark:text-gray-500">
                      {date.toLocaleDateString(locale, { month: "short", day: "numeric" })} {date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                    </time>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Audit log */}
      <div className="space-y-2">
      {logs.map((log) => {
        const actorName = log.actor.name || log.actor.username;
        const isOwn = log.actor.id === userId;
        const meta = log.meta as Record<string, unknown> | null;
        const metaName = (meta?.name as string) ?? null;
        const changes = (meta?.changes ?? null) as AssetChanges | null;
        const snapshot = (meta?.snapshot ?? null) as Record<string, string> | null;
        const count = meta?.count as number | null;

        const cfg = ACTION_CONFIG[log.action] ?? DEFAULT_CFG;
        const Icon = cfg.icon;

        const existing = log.resourceId ? existingById[log.resourceId] : null;
        const assetName = existing?.name ?? metaName;
        const isDeletion = log.action === "asset.deleted" || log.action === "asset.batch_deleted";
        const isDeleted = !existing && !!log.resourceId && !isDeletion;

        const hasDetails = (changes && Object.keys(changes).length > 0) || (snapshot && Object.keys(snapshot).length > 0);

        return (
          <div key={log.id} className="rounded-lg bg-gray-50 dark:bg-gray-900 px-3 py-3">
            {/* Header row */}
            <div className="flex items-start gap-2.5">
              <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${cfg.color}`} />

              <div className="flex-1 min-w-0">
                {/* Actor + action + asset */}
                <p className="text-sm text-gray-900 dark:text-gray-100 leading-snug">
                  <span className={`font-semibold ${isOwn ? "" : "text-amber-700 dark:text-amber-400"}`}>
                    {isOwn ? t("activity.actorYou") : actorName}
                  </span>
                  {" "}
                  <span className="text-gray-600 dark:text-gray-400">{cfg.label.toLowerCase()}</span>
                  {" "}
                  {assetName && (
                    isDeletion ? (
                      <span className="font-medium text-gray-500 dark:text-gray-400 line-through">{assetName}</span>
                    ) : existing ? (
                      <Link href={`/assets/${log.resourceId}`} className={`font-medium ${cfg.color} hover:underline`}>
                        {assetName}
                      </Link>
                    ) : (
                      <span className="font-medium text-gray-500 dark:text-gray-400">{assetName}</span>
                    )
                  )}
                  {count != null && count > 0 && (
                    <span className="text-gray-500 dark:text-gray-400"> {tCommon("itemCount", { count })}</span>
                  )}
                  {isDeleted && (
                    <span className="ms-2 text-xs px-1.5 py-0.5 rounded-md bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400">
                      {t("activity.actionDeleted")}
                    </span>
                  )}
                </p>

                {/* Sub-info: actor email if shared user */}
                {!isOwn && (
                  <p className="text-xs text-amber-600 dark:text-amber-500 mt-0.5">{log.actor.username}</p>
                )}
              </div>

              {/* Timestamp */}
              <div className="flex-shrink-0 text-end">
                <time className="text-xs text-gray-400 dark:text-gray-500 block" title={formatDate(log.createdAt, locale)}>
                  {timeAgo(log.createdAt)}
                </time>
                <span className="text-xs text-gray-300 dark:text-gray-600 block">
                  {log.createdAt.toLocaleDateString(locale, { month: "short", day: "numeric" })}
                </span>
              </div>
            </div>

            {/* Detail section */}
            {hasDetails && (
              <div className="mt-2 pt-2 border-t border-black/5 dark:border-white/10 space-y-1">
                {/* Created / deleted: show snapshot */}
                {snapshot && <SnapshotGrid snapshot={Object.fromEntries(Object.entries(snapshot).map(([k, v]) => [fieldLabel(k), fieldValue(k, v)]))} />}

                {/* Updated: show field-level diff */}
                {changes && Object.entries(changes).map(([label, change]) => (
                  <ChangeRow key={label} label={fieldLabel(label)} change={{ from: fieldValue(label, change.from), to: fieldValue(label, change.to) }} />
                ))}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}
