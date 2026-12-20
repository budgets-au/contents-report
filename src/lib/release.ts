/**
 * Release identity, shared by the sidebar footer and the update check.
 * APP_RELEASE is package.json's plain semver (no "+sha" build suffix), so it
 * can be compared with the image tags published to GHCR.
 */
export const GITHUB_REPO = "budgets-au/contents-report";
export const APP_RELEASE = process.env.NEXT_PUBLIC_APP_RELEASE ?? "0.0.0";
export const SUPPORT_URL = "https://buymeacoffee.com/budgets";

export function releaseUrl(version: string): string {
  return `https://github.com/${GITHUB_REPO}/releases/tag/v${version}`;
}

/** Compares two X.Y.Z strings: -1 / 0 / 1. Malformed input sorts first, so a
 *  mangled registry tag never reads as "newer". */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  for (let i = 0; i < 3; i++) {
    if (pa[i] < pb[i]) return -1;
    if (pa[i] > pb[i]) return 1;
  }
  return 0;
}

function parseSemver(s: string): [number, number, number] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(s);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
