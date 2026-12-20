-- Property type (house, apartment, office, …) — validated in app (src/lib/property-types.ts)
ALTER TABLE "properties" ADD COLUMN "type" TEXT;
