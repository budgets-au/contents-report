/*
  Warnings:

  - You are about to drop the `invites` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `report_shares` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `warrantyNotifiedAt` on the `assets` table. All the data in the column will be lost.
  - You are about to drop the column `emailVerified` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `emailVerifyExpiry` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `emailVerifyToken` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `passwordResetExpiry` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `passwordResetToken` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `plan` on the `users` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "invites_invitedById_idx";

-- DropIndex
DROP INDEX "invites_token_key";

-- DropIndex
DROP INDEX "report_shares_userId_idx";

-- DropIndex
DROP INDEX "report_shares_token_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "invites";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "report_shares";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "property_shares" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "propertyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "property_shares_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "properties" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "property_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_assets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL DEFAULT 'Other',
    "condition" TEXT NOT NULL DEFAULT 'GOOD',
    "brand" TEXT,
    "model" TEXT,
    "serialNumber" TEXT,
    "purchasePrice" DECIMAL,
    "purchaseDate" DATETIME,
    "warrantyExpiry" DATETIME,
    "location" TEXT,
    "notes" TEXT,
    "isInsured" BOOLEAN NOT NULL DEFAULT true,
    "priceLocked" BOOLEAN NOT NULL DEFAULT false,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "rrpNote" TEXT,
    "rrpSources" JSONB,
    "rrpIsEstimate" BOOLEAN,
    "vehicleYear" INTEGER,
    "vin" TEXT,
    "registrationPlate" TEXT,
    "odometerKm" INTEGER,
    "fuelType" TEXT,
    "transmission" TEXT,
    "bodyType" TEXT,
    "engineSize" TEXT,
    "color" TEXT,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "qrCode" BOOLEAN NOT NULL DEFAULT false,
    "propertyId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "assets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assets_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "properties" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_assets" ("bodyType", "brand", "category", "color", "condition", "createdAt", "description", "engineSize", "fuelType", "id", "isInsured", "location", "model", "name", "notes", "odometerKm", "priceLocked", "propertyId", "purchaseDate", "purchasePrice", "qrCode", "quantity", "registrationPlate", "rrpIsEstimate", "rrpNote", "rrpSources", "serialNumber", "tags", "transmission", "updatedAt", "userId", "vehicleYear", "vin", "warrantyExpiry") SELECT "bodyType", "brand", "category", "color", "condition", "createdAt", "description", "engineSize", "fuelType", "id", "isInsured", "location", "model", "name", "notes", "odometerKm", "priceLocked", "propertyId", "purchaseDate", "purchasePrice", "qrCode", "quantity", "registrationPlate", "rrpIsEstimate", "rrpNote", "rrpSources", "serialNumber", "tags", "transmission", "updatedAt", "userId", "vehicleYear", "vin", "warrantyExpiry" FROM "assets";
DROP TABLE "assets";
ALTER TABLE "new_assets" RENAME TO "assets";
CREATE INDEX "assets_userId_idx" ON "assets"("userId");
CREATE INDEX "assets_userId_createdAt_idx" ON "assets"("userId", "createdAt");
CREATE INDEX "assets_userId_purchasePrice_idx" ON "assets"("userId", "purchasePrice");
CREATE INDEX "assets_userId_name_idx" ON "assets"("userId", "name");
CREATE INDEX "assets_userId_category_idx" ON "assets"("userId", "category");
CREATE INDEX "assets_userId_location_idx" ON "assets"("userId", "location");
CREATE INDEX "assets_userId_condition_idx" ON "assets"("userId", "condition");
CREATE INDEX "assets_userId_propertyId_idx" ON "assets"("userId", "propertyId");
CREATE INDEX "assets_propertyId_idx" ON "assets"("propertyId");
CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "image" TEXT,
    "password" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "aiUsageMonth" INTEGER NOT NULL DEFAULT 0,
    "aiUsageResetAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "inputTokensMonth" INTEGER NOT NULL DEFAULT 0,
    "outputTokensMonth" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'AUD',
    "language" TEXT NOT NULL DEFAULT 'en',
    "onboardingComplete" BOOLEAN NOT NULL DEFAULT false,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "new_users" ("aiUsageMonth", "aiUsageResetAt", "createdAt", "currency", "email", "id", "image", "inputTokensMonth", "isAdmin", "language", "name", "onboardingComplete", "outputTokensMonth", "password", "tokenVersion", "updatedAt") SELECT "aiUsageMonth", "aiUsageResetAt", "createdAt", "currency", "email", "id", "image", "inputTokensMonth", "isAdmin", "language", "name", "onboardingComplete", "outputTokensMonth", "password", "tokenVersion", "updatedAt" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "property_shares_userId_idx" ON "property_shares"("userId");

-- CreateIndex
CREATE INDEX "property_shares_propertyId_idx" ON "property_shares"("propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "property_shares_propertyId_userId_key" ON "property_shares"("propertyId", "userId");
