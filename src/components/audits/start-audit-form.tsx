"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useTranslations } from "next-intl";

interface Prop {
  id: string;
  name: string;
  rooms: string[];
}

export function StartAuditForm({ properties }: { properties: Prop[] }) {
  const router = useRouter();
  const t = useTranslations("audits.start");
  const tFields = useTranslations("fields");
  const [propId, setPropId] = useState(properties[0]?.id ?? "");
  const [room, setRoom] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const rooms = properties.find((p) => p.id === propId)?.rooms ?? [];

  async function start() {
    if (!propId || !room) return;
    setStarting(true);
    setError("");
    const res = await fetch("/api/audits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId: propId, location: room }),
    });
    if (res.ok) {
      const d = await res.json();
      router.push(`/audits/${d.id}`);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? t("startFailed"));
      setStarting(false);
    }
  }

  const selectCls =
    "h-9 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500";

  if (properties.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-gray-500 dark:text-gray-400 text-center">
          {t("needRooms")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <ClipboardCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" /> {t("heading")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">{tFields("location")}</label>
            <select
              value={propId}
              onChange={(e) => {
                setPropId(e.target.value);
                setRoom("");
                setError("");
              }}
              className={selectCls}
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">{tFields("room")}</label>
            <select value={room} onChange={(e) => setRoom(e.target.value)} className={selectCls} disabled={rooms.length === 0}>
              <option value="">{t("selectRoom")}</option>
              {rooms.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <Button onClick={start} disabled={!room || starting}>
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : t("start")}
          </Button>
        </div>
        {rooms.length === 0 && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
            {t("noRooms")}
          </p>
        )}
        {error && <p className="text-xs text-red-600 dark:text-red-400 mt-2">{error}</p>}
      </CardContent>
    </Card>
  );
}
