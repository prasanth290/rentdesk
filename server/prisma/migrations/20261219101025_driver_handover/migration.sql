-- CreateTable
CREATE TABLE "RentoutHandover" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rentoutId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "resultStatus" TEXT NOT NULL,
    "receivedBy" TEXT,
    "note" TEXT,
    "signatureUrl" TEXT,
    "photoUrls" TEXT NOT NULL DEFAULT '[]',
    "collectedCents" INTEGER NOT NULL DEFAULT 0,
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RentoutHandover_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RentoutHandover_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Rentout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "assignedToId" INTEGER,
    "driverId" INTEGER,
    "createdById" INTEGER,
    "status" TEXT NOT NULL,
    "rentoutMethod" TEXT NOT NULL,
    "transportDate" DATETIME,
    "transportType" TEXT,
    "bookingDate" DATETIME NOT NULL,
    "rentFrom" DATETIME NOT NULL,
    "rentTo" DATETIME NOT NULL,
    "rentalDurationValue" INTEGER,
    "rentalDurationUnit" TEXT,
    "referralPerson" TEXT,
    "sourceCode" TEXT,
    "branchId" INTEGER NOT NULL,
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "rentalPurpose" TEXT,
    "notes" TEXT,
    "termsTemplate" TEXT,
    "orderSource" TEXT,
    "convertedFromId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Rentout_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rentout_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Rentout_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Rentout_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Rentout_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rentout_convertedFromId_fkey" FOREIGN KEY ("convertedFromId") REFERENCES "Rentout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Rentout" ("assignedToId", "billingAddress", "bookingDate", "branchId", "convertedFromId", "createdAt", "createdById", "customerId", "id", "notes", "orderSource", "organizationId", "referralPerson", "rentFrom", "rentTo", "rentalDurationUnit", "rentalDurationValue", "rentalPurpose", "rentoutMethod", "shippingAddress", "sourceCode", "status", "termsTemplate", "transportDate", "transportType", "type", "updatedAt") SELECT "assignedToId", "billingAddress", "bookingDate", "branchId", "convertedFromId", "createdAt", "createdById", "customerId", "id", "notes", "orderSource", "organizationId", "referralPerson", "rentFrom", "rentTo", "rentalDurationUnit", "rentalDurationValue", "rentalPurpose", "rentoutMethod", "shippingAddress", "sourceCode", "status", "termsTemplate", "transportDate", "transportType", "type", "updatedAt" FROM "Rentout";
DROP TABLE "Rentout";
ALTER TABLE "new_Rentout" RENAME TO "Rentout";
CREATE UNIQUE INDEX "Rentout_convertedFromId_key" ON "Rentout"("convertedFromId");
CREATE INDEX "Rentout_organizationId_idx" ON "Rentout"("organizationId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "RentoutHandover_rentoutId_idx" ON "RentoutHandover"("rentoutId");
