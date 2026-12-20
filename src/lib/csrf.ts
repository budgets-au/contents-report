// Same-origin check for state-changing requests (applied globally in middleware).
//
// The browser's Origin (or Referer) must match the host the request was sent
// to. No configured URL is needed: a cross-site page can't forge Host, and it
// can't add X-Forwarded-Host either (a custom header forces a CORS preflight,
// which this app never approves). Requests with neither Origin nor Referer
// (server-to-server, e.g. curl) are allowed — browsers always send Origin on
// cross-site POST/PUT/PATCH/DELETE.
//
// NEXTAUTH_URL / AUTH_URL, if set, are accepted as an extra allowed origin.

type HeaderReq = { headers: { get(name: string): string | null } };

function allowedHosts(req: HeaderReq): Set<string> {
  const hosts = new Set<string>();
  const add = (v: string | null) => {
    for (const h of (v ?? "").split(",")) if (h.trim()) hosts.add(h.trim().toLowerCase());
  };
  add(req.headers.get("host"));
  add(req.headers.get("x-forwarded-host"));
  for (const url of [process.env.NEXTAUTH_URL, process.env.AUTH_URL]) {
    if (url) { try { hosts.add(new URL(url).host.toLowerCase()); } catch { /* ignore */ } }
  }
  return hosts;
}

export function validateCsrfOrigin(req: HeaderReq): boolean {
  const source = req.headers.get("origin") ?? req.headers.get("referer");
  if (!source) return true; // not a browser cross-site request
  if (source === "null") return false; // sandboxed / opaque origin
  let host: string;
  try { host = new URL(source).host.toLowerCase(); } catch { return false; }
  return allowedHosts(req).has(host);
}
