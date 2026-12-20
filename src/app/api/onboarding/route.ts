import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SUPPORTED_CURRENCIES } from "@/lib/utils";
import { isValidLocale } from "@/lib/i18n";
import { getDefaultCategories } from "@/lib/defaults";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await rateLimit(`onboarding:${session.user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { currency, language } = await req.json();

  const validCurrencies = SUPPORTED_CURRENCIES.map((c) => c.code);
  if (!validCurrencies.includes(currency)) {
    return NextResponse.json({ error: "Invalid currency." }, { status: 400 });
  }
  if (!isValidLocale(language)) {
    return NextResponse.json({ error: "Invalid language." }, { status: 400 });
  }

  // Every account needs a property (items are filed under one): onboarding
  // creates it before calling this, so refuse to finish without one.
  const owned = await prisma.property.count({ where: { userId: session.user.id } });
  if (owned === 0) return NextResponse.json({ error: "Add a location first." }, { status: 400 });

  // Update user prefs and mark onboarding complete
  const { count } = await prisma.user.updateMany({
    where: { id: session.user.id },
    data: { currency, language, onboardingComplete: true },
  });

  // User doesn't exist yet (race condition with OAuth) — skip seeding
  if (count === 0) return NextResponse.json({ ok: true });

  // Seed default categories in selected language (only if none exist yet)
  const existingCategories = await prisma.userCategory.count({ where: { userId: session.user.id } });
  if (existingCategories === 0) {
    const categories = getDefaultCategories(language);
    await prisma.userCategory.createMany({
      data: categories.map((c) => ({ userId: session.user.id, ...c, isSystem: true })),
    });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set("locale", language, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
  return response;
}
