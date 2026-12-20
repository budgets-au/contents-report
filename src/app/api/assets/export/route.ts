import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { parseTags } from "@/lib/asset-validators";
import JSZip from "jszip";
import path from "path";

function esc(val: unknown): string {
  if (val === null || val === undefined) return "";
  const s = String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!await rateLimit(`export:${session.user.id}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many export requests. Try again in an hour." }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const search   = searchParams.get("search") ?? undefined;
  const category = searchParams.get("category") ?? undefined;
  const location = searchParams.get("location") ?? undefined;
  const tag      = searchParams.get("tag") ?? undefined;
  const includeParam = searchParams.get("include") ?? "";
  const include = new Set(includeParam.split(",").map((s) => s.trim()).filter(Boolean));
  const withImages = include.has("images");

  const where: Record<string, unknown> = { userId: session.user.id };
  if (search) where.OR = [
    { name: { contains: search } },
    { brand: { contains: search } },
    { model: { contains: search } },
  ];
  if (category) where.category = category;
  if (location) where.location = location;
  if (tag) where.tags = { contains: `"${tag}"` };

  const assets = await prisma.asset.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      name: true, brand: true, model: true, serialNumber: true,
      category: true, condition: true, location: true,
      property: { select: { name: true } },
      purchasePrice: include.has("financial") ? true : undefined,
      purchaseDate: true, warrantyExpiry: true,
      tags: true, notes: true, description: true, isInsured: true,
      images: withImages
        ? { select: { url: true, isPrimary: true }, orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }] }
        : false,
    },
  });

  // Build CSV headers
  const headers: string[] = [
    "Name", "Brand", "Model", "Serial Number", "Category", "Condition", "Location", "Room",
  ];
  if (include.has("financial")) headers.push("Purchase Price");
  headers.push("Purchase Date", "Warranty Expiry", "Tags", "Notes", "Description", "Insured");
  if (withImages) headers.push("Images");

  const rows = assets.map((a) => {
    const cells: unknown[] = [
      a.name, a.brand, a.model, a.serialNumber,
      a.category, a.condition, a.property?.name ?? "", a.location,
    ];
    if (include.has("financial")) {
      cells.push(a.purchasePrice?.toString() ?? "");
    }
    cells.push(
      a.purchaseDate ? a.purchaseDate.toISOString().split("T")[0] : "",
      a.warrantyExpiry ? a.warrantyExpiry.toISOString().split("T")[0] : "",
      parseTags(a.tags).join("; "),
      a.notes,
      a.description,
      a.isInsured ? "Yes" : "No",
    );
    if (withImages) {
      const imgs = (a.images as { url: string; isPrimary: boolean }[] | undefined) ?? [];
      const names = imgs.map((img) => {
        try { return path.basename(new URL(img.url).pathname); } catch { return path.basename(img.url); }
      }).join("; ");
      cells.push(names);
    }
    return cells.map(esc).join(",");
  });

  const csv = [headers.join(","), ...rows].join("\n");
  const date = new Date().toISOString().split("T")[0];


  // If images not requested → return plain CSV
  if (!withImages) {
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="contentsreport-${date}.csv"`,
      },
    });
  }

  // With images → build a ZIP containing assets.csv + images/

  // Collect unique image URLs across all assets
  const seenUrls: Record<string, true> = {};
  const allImages: string[] = [];
  for (const a of assets) {
    const imgs = (a.images as { url: string }[] | undefined) ?? [];
    for (const img of imgs) {
      if (!seenUrls[img.url]) { seenUrls[img.url] = true; allImages.push(img.url); }
    }
  }

  const zip = new JSZip();
  zip.file("assets.csv", csv);
  const imgFolder = zip.folder("images")!;

  // Fetch images in batches to avoid exhausting connection limits
  const MAX_EXPORT_SIZE = 500 * 1024 * 1024;
  const BATCH_SIZE = 10;
  let totalImageSize = 0;
  for (let i = 0; i < allImages.length; i += BATCH_SIZE) {
    const batch = allImages.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          // Defence-in-depth: only fetch from Vercel Blob storage — reject any URL that
          // somehow reached the DB without passing the host check at write time.
          const parsed = new URL(url);
          if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".blob.vercel-storage.com")) return;
          const res = await fetch(url);
          if (!res.ok) return;
          const buffer = Buffer.from(await res.arrayBuffer());
          totalImageSize += buffer.length;
          if (totalImageSize > MAX_EXPORT_SIZE) return;
          imgFolder.file(path.basename(new URL(url).pathname), buffer);
        } catch {
          // Fetch failed — skip silently
        }
      })
    );
    if (totalImageSize > MAX_EXPORT_SIZE) break;
  }

  if (totalImageSize > MAX_EXPORT_SIZE) {
    return NextResponse.json(
      { error: "Export too large. Apply filters to reduce the number of items, or export without images." },
      { status: 413 }
    );
  }

  const zipUint8 = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
  const zipBuffer = Buffer.from(zipUint8);

  return new Response(zipBuffer, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="contentsreport-${date}.zip"`,
    },
  });
}
