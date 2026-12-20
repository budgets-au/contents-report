// Skip validation during Next.js build — vars are only required at runtime.
if (process.env.NEXT_PHASE !== "phase-production-build") {
  // No DATABASE_URL (inventories are created/opened in the app) and no URL.
  // AUTH_SECRET is supplied by scripts/ensure-secret.mjs (entrypoint / npm
  // scripts), which generates and persists one if none is configured.
  const REQUIRED = ["AUTH_SECRET"] as const;
  for (const key of REQUIRED) {
    if (!process.env[key]) {
      throw new Error(`Missing ${key}. Start the app with "npm run dev" / "npm start" (or the Docker image), which generate it automatically.`);
    }
  }
}

export {};
