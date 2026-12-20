"use server";

import { cookies } from "next/headers";
import type { ReportSettings } from "@/lib/report-settings";
import { REPORT_SETTINGS_COOKIE } from "@/lib/report-settings";

export async function updateReportSettings(settings: ReportSettings) {
  cookies().set(REPORT_SETTINGS_COOKIE, JSON.stringify(settings), {
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // 90 days
    httpOnly: true,
    sameSite: "lax",
  });
}
