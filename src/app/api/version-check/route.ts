import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { GITHUB_REPO, compareSemver } from "@/lib/release";

// Latest released version, from the semver tags of the public image on GHCR
// (anonymous pull token, no credentials). Always answers 200 with
// { latest: string | null }: a registry hiccup or an offline instance just
// hides the "New release" link. One upstream check per hour per container.
export const dynamic = "force-dynamic";

const TOKEN_URL = `https://ghcr.io/token?service=ghcr.io&scope=repository:${GITHUB_REPO}:pull`;
const TAGS_URL = `https://ghcr.io/v2/${GITHUB_REPO}/tags/list?n=100`;
const TTL_MS = 60 * 60 * 1000;

let cached: { at: number; latest: string | null } | null = null;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!cached || Date.now() - cached.at > TTL_MS) {
    let latest: string | null = null;
    try {
      latest = await fetchLatestTag();
    } catch (err) {
      console.error("[version-check]", err instanceof Error ? err.message : err);
    }
    cached = { at: Date.now(), latest };
  }
  return NextResponse.json({ latest: cached.latest });
}

async function fetchLatestTag(): Promise<string | null> {
  const tokenRes = await fetch(TOKEN_URL, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
  const { token } = (await tokenRes.json()) as { token?: string };
  if (!token) throw new Error("no token");

  // tags/list pages at 100; follow the Link: <…>; rel="next" header.
  const tags: string[] = [];
  let url: string | null = TAGS_URL;
  for (let i = 0; i < 20 && url; i++) {
    const res: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`tags ${res.status}`);
    const body = (await res.json()) as { tags?: string[] };
    tags.push(...(body.tags ?? []));
    url = nextLink(res.headers.get("link"));
  }
  const releases = tags.filter((t) => /^\d+\.\d+\.\d+$/.test(t)).sort((a, b) => compareSemver(b, a));
  return releases[0] ?? null;
}

function nextLink(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const m = part.match(/<([^>]+)>\s*;\s*rel="?next"?/i);
    if (m) return m[1].startsWith("http") ? m[1] : `https://ghcr.io${m[1]}`;
  }
  return null;
}
