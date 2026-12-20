import { promises as fs } from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import sharp from "sharp";

// Local file storage under public/uploads (served by Next at /uploads/...).
// In the container this directory is a mounted volume so files persist.
const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads");

async function writeLocalFile(subdir: string, filename: string, data: Buffer): Promise<string> {
  const dir = path.join(UPLOADS_ROOT, subdir);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), data);
  // Public URL path (POSIX separators regardless of host OS)
  return `/uploads/${subdir}/${filename}`.replace(/\\/g, "/");
}

/** A user-facing validation failure (safe to show the client), unlike internal fs/sharp errors. */
export class UploadError extends Error {}

/** Client-safe message for an upload failure: validation text, or a generic fallback. */
export function uploadErrorMessage(err: unknown, fallback = "Upload failed."): string {
  if (err instanceof UploadError) return err.message;
  console.error("upload failed:", err);
  return fallback;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "jpg",
  "image/heif": "jpg",
};

/**
 * Verify file magic bytes match an allowed image type.
 * Client-supplied MIME types can be faked; check actual file content.
 */
export function verifyImageMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) return true;

  // GIF: 47 49 46 38 (GIF8)
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) return true;

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) return true;

  // HEIC/HEIF: ISO Base Media File Format — ftyp box at offset 4 (bytes 4-7 = "ftyp")
  // Must also check the brand at bytes 8-11 because MP4, MOV, and M4A share the same ftyp header.
  // Valid HEIC/HEIF brands: heic, heis, hevx, heim, heix, mif1, msf1, hevc, hevs, avif, avis
  if (buffer.length >= 12 &&
    buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70
  ) {
    const brand = buffer.toString("ascii", 8, 12);
    const HEIC_BRANDS = ["heic", "heis", "hevx", "heim", "heix", "mif1", "msf1", "hevc", "hevs", "avif", "avis"];
    return HEIC_BRANDS.includes(brand);
  }

  return false;
}

export async function saveUploadedFile(
  file: File,
  subdir: string
): Promise<{ filename: string; url: string; size: number }> {
  if (file.size > MAX_FILE_SIZE) {
    throw new UploadError("File too large (max 10 MB)");
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new UploadError("Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  if (!verifyImageMagicBytes(buffer)) {
    throw new UploadError("File content does not match an allowed image format.");
  }

  const ext = MIME_TO_EXT[file.type] ?? "jpg";

  // Resize to max 1920px, strip metadata, auto-rotate
  const resizedBuffer = file.type === "image/gif"
    ? buffer
    : await sharp(buffer)
        .resize(1920, 1920, { fit: "inside", withoutEnlargement: true })
        .rotate()
        .toBuffer();

  const filename = `${uuidv4()}.${ext}`;

  const url = await writeLocalFile(subdir, filename, resizedBuffer);

  // Generate and write thumbnail at max 200x200
  try {
    const thumbBuffer = file.type === "image/gif"
      ? resizedBuffer
      : await sharp(resizedBuffer)
          .resize(200, 200, { fit: "inside", withoutEnlargement: true })
          .toBuffer();
    const thumbFilename = filename.replace(`.${ext}`, `_thumb.${ext}`);
    await writeLocalFile(subdir, thumbFilename, thumbBuffer);
  } catch {
    // Thumbnail generation is best-effort
  }

  return {
    filename,
    url,
    size: resizedBuffer.length,
  };
}


const RECEIPT_MAX_SIZE = 20 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function verifyReceiptMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 8) return false;
  if (mimeType === "application/pdf") {
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
  }
  return verifyImageMagicBytes(buffer);
}

export async function saveReceiptFile(
  file: File,
  subdir: string
): Promise<{ filename: string; url: string; size: number; mimeType: string }> {
  if (file.size > RECEIPT_MAX_SIZE) throw new UploadError("File too large (max 20 MB)");
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) throw new UploadError("Invalid file type. Only JPEG, PNG, WebP, and PDF are allowed.");

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!verifyReceiptMagicBytes(buffer, file.type)) throw new UploadError("File content does not match declared type.");

  const RECEIPT_MIME_TO_EXT: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  };
  const ext = RECEIPT_MIME_TO_EXT[file.type] ?? "bin";
  const filename = `${uuidv4()}.${ext}`;

  const url = await writeLocalFile(subdir, filename, buffer);

  return { filename, url, size: file.size, mimeType: file.type };
}

// Resolve a stored /uploads/... URL to an absolute path inside UPLOADS_ROOT,
// or null if it points anywhere else (path-traversal / remote URL guard).
function resolveUploadPath(url: string): string | null {
  if (!url.startsWith("/uploads/")) return null;
  const rel = url.slice("/uploads/".length);
  const abs = path.resolve(UPLOADS_ROOT, rel);
  if (abs !== UPLOADS_ROOT && !abs.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return abs;
}

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".gif": "image/gif", ".webp": "image/webp",
};

/**
 * Read a locally-stored /uploads/... image and return it base64-encoded.
 * Used to inline staged images for the AI identify call (a local path is not
 * fetchable by an external API). Returns null for unsafe or missing paths.
 */
export async function readLocalUpload(url: string): Promise<{ base64: string; mediaType: string } | null> {
  const abs = resolveUploadPath(url);
  if (!abs) return null;
  const ext = path.extname(abs).toLowerCase();
  const mediaType = EXT_TO_MIME[ext] ?? "image/jpeg";
  try {
    const buf = await fs.readFile(abs);
    return { base64: buf.toString("base64"), mediaType };
  } catch {
    return null;
  }
}

export async function deleteUploadedFile(url: string) {
  if (!url) return;
  // Only delete local /uploads/ files; ignore anything else (e.g. remote URLs).
  const abs = resolveUploadPath(url);
  if (!abs) return;
  try {
    await fs.unlink(abs);
  } catch {
    // already gone — fine
  }
  // Best-effort: remove the matching thumbnail sibling (name_thumb.ext)
  const ext = path.extname(abs);
  const thumb = ext ? abs.slice(0, -ext.length) + "_thumb" + ext : abs + "_thumb";
  try {
    await fs.unlink(thumb);
  } catch {
    // no thumb — fine
  }
}
