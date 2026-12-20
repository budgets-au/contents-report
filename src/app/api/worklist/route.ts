import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile, deleteUploadedFile } from "@/lib/upload";
import { revalidateTag } from "next/cache";
import { userWorklistTag } from "@/lib/cache";
import { validatePropertyOwnership } from "@/lib/asset-validators";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`worklist-get:${session.user.id}`, 120, 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(500, Math.max(1, parseInt(searchParams.get("limit") ?? "20") || 20));
  const location = searchParams.get("location") ?? "";
  const idsOnly = searchParams.get("idsOnly") === "true";

  const where: { userId: string; location?: string | null } = { userId: session.user.id };
  if (location) where.location = location;

  if (idsOnly) {
    const ids = await prisma.worklistPhoto.findMany({
      where,
      orderBy: [{ location: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    return NextResponse.json({ ids: ids.map((i) => i.id) });
  }

  const [items, total] = await Promise.all([
    prisma.worklistPhoto.findMany({
      where,
      orderBy: [{ location: "asc" }, { createdAt: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.worklistPhoto.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, limit, hasMore: page * limit < total });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`upload:${session.user.id}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });
  }

  try {
    const formData = await req.formData();
    const location = (formData.get("location") as string | null)?.trim() || null;
    const propertyId = (formData.get("propertyId") as string | null)?.trim() || null;
    const files = formData.getAll("files") as File[];

    if (!files.length) return NextResponse.json({ error: "No files provided." }, { status: 400 });
    if (location && location.length > 200) return NextResponse.json({ error: "Room name too long." }, { status: 400 });
    if (propertyId && !(await validatePropertyOwnership(propertyId, session.user.id))) {
      return NextResponse.json({ error: "Invalid location." }, { status: 400 });
    }

    const created = await Promise.all(
      files.map(async (file) => {
        const { url, filename } = await saveUploadedFile(file, "assets");
        return prisma.worklistPhoto.create({
          data: { userId: session.user.id, filename, url, location, propertyId },
        });
      })
    );

    revalidateTag(userWorklistTag(session.user.id));
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`delete-worklist-batch:${session.user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  let ids: string[];
  try {
    ({ ids } = await req.json());
    if (!Array.isArray(ids) || ids.length === 0) throw new Error();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Fetch only photos owned by this user
  const photos = await prisma.worklistPhoto.findMany({
    where: { id: { in: ids }, userId: session.user.id },
    select: { id: true, url: true },
  });

  if (photos.length === 0) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await prisma.worklistPhoto.deleteMany({ where: { id: { in: photos.map((p) => p.id) } } });
  await Promise.allSettled(photos.map((p) => deleteUploadedFile(p.url).catch((err) => console.error("blob delete failed (worklist batch)", p.url, err))));

  return NextResponse.json({ deleted: photos.length });
}
