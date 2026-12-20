import { NextResponse } from "next/server";
import { saveUploadedFile, uploadErrorMessage } from "@/lib/upload";
import { rateLimit } from "@/lib/rate-limit";
import { resolveSession } from "@/lib/share-context";

/**
 * POST /api/upload/stage
 *
 * Eagerly uploads a photo to Vercel Blob under staging/{userId}/ before an
 * asset ID exists. No DB record is created — the caller should pass the
 * returned URLs to POST /api/assets as `stagedImages` so AssetImage records
 * are created atomically with the asset.
 *
 * Reuses the same rate limit bucket as /api/upload so users can't bypass it
 * by staging instead of uploading directly.
 */
export async function POST(req: Request) {
  const resolved = await resolveSession();
  if (!resolved) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`upload:${resolved.callerId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });
  }

  const formData = await req.formData();
  const files = formData.getAll("files") as File[];

  if (!files.length) return NextResponse.json({ error: "No files provided." }, { status: 400 });

  const staged: { url: string; size: number }[] = [];
  const errors: string[] = [];

  for (const file of files) {
    try {
      const { url, size } = await saveUploadedFile(file, `staging/${resolved.userId}`);
      staged.push({ url, size });
    } catch (err) {
      errors.push(uploadErrorMessage(err));
    }
  }

  if (errors.length > 0 && staged.length === 0) {
    return NextResponse.json({ error: errors[0] }, { status: 400 });
  }

  return NextResponse.json({ staged });
}
