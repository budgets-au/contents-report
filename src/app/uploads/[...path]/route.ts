import { NextResponse } from "next/server";
import { promises as fs, createReadStream } from "fs";
import path from "path";
import { Readable } from "stream";

// Serve uploaded files from the local volume. `next start` only serves files
// that exist in public/ at boot, so runtime uploads 404 via static serving —
// this route reads from disk per request so freshly-uploaded files load too.
// Public (middleware excludes /uploads/); UUID paths are unguessable.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads");

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif",
  ".heic": "image/heic", ".pdf": "application/pdf",
};

export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const rel = (params.path ?? []).join("/");
  const abs = path.resolve(UPLOADS_ROOT, rel);
  // Confine strictly to the uploads root (path-traversal guard).
  if (abs !== UPLOADS_ROOT && !abs.startsWith(UPLOADS_ROOT + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  const stat = await fs.stat(abs).catch(() => null);
  if (!stat || !stat.isFile()) return new NextResponse("Not found", { status: 404 });

  const type = MIME[path.extname(abs).toLowerCase()] ?? "application/octet-stream";
  return new Response(Readable.toWeb(createReadStream(abs)) as unknown as ReadableStream, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
