import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Import is not available." }, { status: 410 });
}
