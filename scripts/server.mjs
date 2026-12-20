// Production server: Next.js behind a tiny HTTP wrapper that adds request logging
// (Next has no access log of its own). Used by the container and `npm start`.
//
// LOG_LEVEL (env, default "error"):
//   error  — log requests that end in a 5xx
//   info   — also log 4xx (refused / not found / validation errors)
//   debug  — log every request (static assets excepted) with status and duration
//
// Lines look like:  2026-12-18T10:05:00.123Z [http] 404 GET /api/locations?propertyId=… 3ms
// (requests taking 1s or more are marked SLOW)
import { createServer } from "http";
import next from "next";

const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || "0.0.0.0";
const level = (process.env.LOG_LEVEL || "error").toLowerCase();
const minStatus = level === "debug" ? 0 : level === "info" ? 400 : 500;

// Build output, icons and fonts are noise even at debug level.
const QUIET = /^\/(_next\/static|_next\/image|icons\/|favicon|sw\.js|manifest|workbox-)/;

const app = next({ dev: false, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

createServer((req, res) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const status = res.statusCode;
    if (status < minStatus) return;
    const url = req.url || "/";
    if (status < 400 && QUIET.test(url)) return;
    const ms = Number((process.hrtime.bigint() - start) / 1000000n);
    // Long query strings (search terms, ids) are trimmed, not dropped.
    const shown = url.length > 160 ? url.slice(0, 157) + "…" : url;
    const line = `${new Date().toISOString()} [http] ${status} ${req.method} ${shown} ${ms}ms${ms >= 1000 ? " SLOW" : ""}`;
    if (status >= 500) console.error(line);
    else console.log(line);
  });
  handle(req, res);
}).listen(port, hostname, () => {
  console.log(`[server] ready on http://${hostname}:${port} (LOG_LEVEL=${level})`);
});
