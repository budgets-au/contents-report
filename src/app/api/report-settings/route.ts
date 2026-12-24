import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { REPORT_SETTINGS_COOKIE, parseReportSettings } from "@/lib/report-settings";

// Saves the report page's filters (location, room, grouping, audit mode) in a
// cookie. A route handler rather than a Server Action: the app uses no Server
// Actions, which keeps it clear of that class of Next.js advisories.
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`report-settings:${session.user.id}`, 120, 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await req.text().catch(() => "");
  const settings = parseReportSettings(body.slice(0, 2000));

  const response = NextResponse.json({ ok: true });
  response.cookies.set(REPORT_SETTINGS_COOKIE, JSON.stringify(settings), {
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // 90 days
    httpOnly: true,
    sameSite: "lax",
  });
  return response;
}
