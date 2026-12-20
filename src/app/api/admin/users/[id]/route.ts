import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { revalidateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminUser } from "@/lib/admin";
import { deleteUserAndData } from "@/lib/delete-user";
import { validatePassword } from "@/lib/password-validation";
import { rateLimit } from "@/lib/rate-limit";

// Admin: set a user's password (invalidates their sessions) and/or toggle admin.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!await isAdminUser(session.user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (!await rateLimit(`admin-user-patch:${session.user.id}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const targetId = params.id;
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, isAdmin: true, username: true } });
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const data: { password?: string; tokenVersion?: { increment: number }; isAdmin?: boolean; mustChangePassword?: boolean } = {};

  if (body.password !== undefined) {
    const pwdError = validatePassword(typeof body.password === "string" ? body.password : "", { username: target.username });
    if (pwdError) return NextResponse.json({ error: pwdError }, { status: 400 });
    data.password = await bcrypt.hash(body.password, 13);
    data.tokenVersion = { increment: 1 }; // force re-login everywhere
    // A reset password is temporary by default: they choose their own at next sign-in.
    data.mustChangePassword = body.mustChangePassword !== false && targetId !== session.user.id;
  }

  if (typeof body.isAdmin === "boolean") {
    if (body.isAdmin === false && target.isAdmin) {
      if (targetId === session.user.id) {
        return NextResponse.json({ error: "You cannot remove your own admin access." }, { status: 400 });
      }
      const adminCount = await prisma.user.count({ where: { isAdmin: true } });
      if (adminCount <= 1) {
        return NextResponse.json({ error: "Cannot remove the last admin." }, { status: 400 });
      }
    }
    data.isAdmin = body.isAdmin;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  await prisma.user.update({ where: { id: targetId }, data });
  revalidateTag("admin-stats");
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await isAdminUser(session.user.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const targetId = params.id;

  if (targetId === session.user.id) {
    return NextResponse.json({ error: "You cannot delete your own account here. Use account settings." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, isAdmin: true } });
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (target.isAdmin) return NextResponse.json({ error: "Cannot delete an admin user." }, { status: 400 });

  await deleteUserAndData(targetId);

  revalidateTag("admin-stats");
  return NextResponse.json({ ok: true });
}
