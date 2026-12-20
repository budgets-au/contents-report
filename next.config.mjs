import withSerwistInit from "@serwist/next";
import createNextIntlPlugin from "next-intl/plugin";
import { readFileSync } from "fs";

const { version: pkgVersion } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url)));
// Fold the build's git short SHA (passed as GIT_SHA build arg) into the version
// so operators can confirm exactly which build is running, e.g. "1.0.3+1292b62".
const gitSha = process.env.GIT_SHA?.trim();
const appVersion = gitSha ? `${pkgVersion}+${gitSha}` : pkgVersion;

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Set router cache TTL for dynamic routes (those using cookies/headers) to 0
    // so navigating back to a filtered /assets page always fetches fresh content.
    staleTimes: {
      dynamic: 0,
    },
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
    // Plain semver, for release links and the update check.
    NEXT_PUBLIC_APP_RELEASE: pkgVersion,
  },
  images: {
    localPatterns: [
      { pathname: "/uploads/**" },
    ],
  },
  async headers() {
    return [
      // Security headers on all routes
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=self, microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // 'unsafe-inline' is required by Next.js App Router (flight data / __next_f inline
              // scripts). A nonce-based approach is needed to remove it; tracked as future work.
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "connect-src 'self'",
              "worker-src 'self'",
              "font-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default withSerwist(withNextIntl(nextConfig));
