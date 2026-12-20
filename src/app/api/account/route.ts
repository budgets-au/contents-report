import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { rateLimit } from "@/lib/rate-limit";
import { SUPPORTED_CURRENCIES } from "@/lib/utils";
import { isValidLocale } from "@/lib/i18n";
import { deleteUserAndData } from "@/lib/delete-user";
import { validatePassword } from "@/lib/password-validation";
import { validateUsername, normalizeUsername } from "@/lib/asset-validators";

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit: 10 account updates per user per 15 minutes
  if (!await rateLimit(`account:${session.user.id}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const body = await req.json();
  const { name, username, currency, language, currentPassword, newPassword } = body;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { password: true, username: true, mustChangePassword: true, isAdmin: true },
  });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const updates: Record<string, unknown> = {};

  if (name !== undefined) {
    if (typeof name !== "string" || name.length > 100) {
      return NextResponse.json({ error: "Name must be 100 characters or fewer." }, { status: 400 });
    }
    updates.name = name.trim() || null;
  }

  if (username !== undefined) {
    const usernameError = validateUsername(username);
    if (usernameError) return NextResponse.json({ error: usernameError }, { status: 400 });
    const normalized = normalizeUsername(username);
    const taken = await prisma.user.findFirst({ where: { username: normalized, id: { not: session.user.id } }, select: { id: true } });
    if (taken) return NextResponse.json({ error: "That username is taken." }, { status: 400 });
    updates.username = normalized;
  }

  if (currency !== undefined) {
    const valid = SUPPORTED_CURRENCIES.map((c) => c.code);
    if (!valid.includes(currency)) {
      return NextResponse.json({ error: "Invalid currency." }, { status: 400 });
    }
    updates.currency = currency;
  }

  if (language !== undefined) {
    if (!isValidLocale(language)) {
      return NextResponse.json({ error: "Invalid language." }, { status: 400 });
    }
    updates.language = language;
  }

  if (newPassword !== undefined) {
    if (!user.password) {
      return NextResponse.json({ error: "Password change is not available for OAuth accounts." }, { status: 400 });
    }
    // Replacing an admin-set temporary password: they signed in with it moments
    // ago, so it isn't asked for again. Otherwise the current password is required.
    if (!user.mustChangePassword) {
      if (typeof currentPassword !== "string" || !currentPassword) {
        return NextResponse.json({ error: "Current password is required." }, { status: 400 });
      }
      const match = await bcrypt.compare(currentPassword, user.password);
      if (!match) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }
    }
    const nextUsername = typeof updates.username === "string" ? updates.username : user.username;
    const pwdError = validatePassword(typeof newPassword === "string" ? newPassword : "", { username: nextUsername });
    if (pwdError) return NextResponse.json({ error: pwdError }, { status: 400 });
    if (await bcrypt.compare(newPassword, user.password)) {
      return NextResponse.json({ error: "Choose a password different from the current one." }, { status: 400 });
    }
    updates.password = await bcrypt.hash(newPassword, 13);
    updates.tokenVersion = { increment: 1 }; // sign out other sessions
    updates.mustChangePassword = false;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  await prisma.user.update({ where: { id: session.user.id }, data: updates });

  const response = NextResponse.json({ ok: true, ...(typeof updates.username === "string" ? { username: updates.username } : {}) });
  if (language !== undefined && isValidLocale(language)) {
    response.cookies.set("locale", language, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
  }
  return response;
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`account-delete:${session.user.id}`, 3, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { confirm } = await req.json();
  if (confirm !== "DELETE") {
    return NextResponse.json({ error: "Confirmation required." }, { status: 400 });
  }

  // Don't let the last admin delete themselves — nobody could manage the app.
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true } });
  if (me?.isAdmin && await prisma.user.count({ where: { isAdmin: true } }) <= 1) {
    return NextResponse.json({ error: "You're the only admin. Make someone else an admin before deleting your account." }, { status: 400 });
  }

  await deleteUserAndData(session.user.id);

  // Clear auth cookies by redirecting to sign-out
  const response = NextResponse.json({ ok: true });
  // Clear the session cookies so the client is logged out
  response.cookies.set("next-auth.session-token", "", { maxAge: 0, path: "/" });
  response.cookies.set("__Secure-next-auth.session-token", "", { maxAge: 0, path: "/" });
  response.cookies.set("locale", "", { maxAge: 0, path: "/" });
  return response;
}
