import { NextResponse } from "next/server";

// Public, unauthenticated build marker so operators can confirm which image
// is actually running. The value is the package version plus the git short
// SHA, baked in at build time via NEXT_PUBLIC_APP_VERSION (e.g. "1.1.0+abc1234").
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    name: "contents-report",
    version: process.env.NEXT_PUBLIC_APP_VERSION || "unknown",
  });
}
