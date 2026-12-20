import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { validateCsrfOrigin } from "@/lib/csrf";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAuthPage = pathname.startsWith("/login");
  const isSetup = pathname === "/setup" || pathname === "/api/setup";
  const isPublic = pathname === "/" || isAuthPage || isSetup || pathname.startsWith("/api/auth")
    || pathname === "/api/version"
    || pathname === "/manifest.webmanifest"
    || pathname === "/sw.js"
    || pathname === "/offline"
    || pathname.startsWith("/icons/")
    || pathname === "/icon.svg"
    // Cron routes authenticate via CRON_SECRET bearer token, not session cookies
    || pathname.startsWith("/api/cron/");

  // CSRF: block cross-origin mutations on non-exempt routes
  const isMutation = ["POST", "PATCH", "DELETE", "PUT"].includes(req.method);
  const isCsrfExempt = pathname.startsWith("/api/cron/")
    || pathname.startsWith("/api/auth/");
  if (isMutation && !isCsrfExempt && !validateCsrfOrigin(req)) {
    return new NextResponse(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  // HTTPS directly, or behind a TLS-terminating reverse proxy → Auth.js uses the
  // __Secure- cookie name; read the matching cookie. No configured URL needed.
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || req.nextUrl.protocol.replace(":", "");
  const secureCookie = proto === "https";
  const token = await getToken({ req, secret: process.env.AUTH_SECRET, secureCookie });
  const isLoggedIn = !!token;

  if (!isLoggedIn && !isPublic) {
    const loginUrl = new URL("/login", req.url);
    const fullPath = req.nextUrl.search ? `${pathname}${req.nextUrl.search}` : pathname;
    loginUrl.searchParams.set("callbackUrl", fullPath);
    return NextResponse.redirect(loginUrl);
  }

  // /login is NOT redirected here for "logged-in" visitors: the cookie may be
  // stale (account not in the active inventory, password reset). The login page
  // checks the session server-side instead, which avoids a redirect loop.
  if (isLoggedIn && (pathname === "/" || pathname === "/dashboard")) {
    return NextResponse.redirect(new URL("/assets", req.url));
  }

  return NextResponse.next();
}

export const config = {
  // Exclude /uploads (locally-served user files, UUID-named) so images load for
  // everyone incl. unauthenticated public share pages — they were external Blob
  // URLs before and never passed through middleware.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads/).*)"],
  unstable_allowDynamic: ["/node_modules/jose/**"],
};
