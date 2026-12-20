-- CreateTable
CREATE TABLE "room_audits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "propertyId" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "accountId" TEXT NOT NULL,
    "performedById" TEXT NOT NULL,
    "note" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "room_audits_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "properties" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "room_audits_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "room_audits_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "room_audit_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "auditId" TEXT NOT NULL,
    "assetId" TEXT,
    "checked" BOOLEAN NOT NULL DEFAULT false,
    "checkedAt" DATETIME,
    CONSTRAINT "room_audit_items_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "room_audits" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "room_audit_items_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "assets" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "room_audits_propertyId_idx" ON "room_audits"("propertyId");

-- CreateIndex
CREATE INDEX "room_audits_accountId_idx" ON "room_audits"("accountId");

-- CreateIndex
CREATE INDEX "room_audit_items_auditId_idx" ON "room_audit_items"("auditId");

-- CreateIndex
CREATE UNIQUE INDEX "room_audit_items_auditId_assetId_key" ON "room_audit_items"("auditId", "assetId");
