import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { revalidateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminUser } from "@/lib/admin";
import { validateUsername, normalizeUsername } from "@/lib/asset-validators";
import { validatePassword } from "@/lib/password-validation";
import { rateLimit } from "@/lib/rate-limit";

// Admin-provisioned account creation (there is no public sign-up).
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (!await rateLimit(`admin-create-user:${session.user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const { name, username, password, isAdmin: makeAdmin, mustChangePassword } = body ?? {};

  const usernameError = validateUsername(username);
  if (usernameError) return NextResponse.json({ error: usernameError }, { status: 400 });
  const pwdError = validatePassword(typeof password === "string" ? password : "", { username });
  if (pwdError) return NextResponse.json({ error: pwdError }, { status: 400 });
  if (name != null && (typeof name !== "string" || name.length > 100)) {
    return NextResponse.json({ error: "Name is too long." }, { status: 400 });
  }

  const normalizedUsername = normalizeUsername(username);
  const isAdmin = makeAdmin === true;

  const existing = await prisma.user.findUnique({ where: { username: normalizedUsername }, select: { id: true } });
  if (existing) return NextResponse.json({ error: "A user with this username already exists." }, { status: 400 });

  const hashedPassword = await bcrypt.hash(password, 13);
  await prisma.user.create({
    data: {
      name: (typeof name === "string" && name.trim()) ? name.trim() : null,
      username: normalizedUsername,
      password: hashedPassword,
      isAdmin,
      // Default: the admin hands over a temporary password and the person
      // picks their own at first sign-in (there's no email to send a link).
      mustChangePassword: mustChangePassword !== false,
    },
  });

  revalidateTag("admin-stats");
  return NextResponse.json({ ok: true }, { status: 201 });
}
