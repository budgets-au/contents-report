import { NextResponse } from "next/server";

// Deprecated: per-user locations have been replaced by per-property locations.
// Manage locations via /api/properties/[id]/locations/[locId] instead.
export async function PATCH() {
  return NextResponse.json({ error: "Use /api/properties/[id]/locations/[locId]" }, { status: 410 });
}

export async function DELETE() {
  return NextResponse.json({ error: "Use /api/properties/[id]/locations/[locId]" }, { status: 410 });
}
