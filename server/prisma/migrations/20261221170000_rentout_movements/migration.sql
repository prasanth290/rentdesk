-- CreateTable
CREATE TABLE "RentoutMovement" (
    "id" SERIAL NOT NULL,
    "rentoutId" TEXT NOT NULL,
    "lineItemId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "serials" TEXT,
    "condition" TEXT,
    "note" TEXT,
    "receiptNo" TEXT,
    "photoUrls" TEXT NOT NULL DEFAULT '[]',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "byName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentoutMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RentoutMovement_rentoutId_idx" ON "RentoutMovement"("rentoutId");

-- CreateIndex
CREATE INDEX "RentoutMovement_lineItemId_idx" ON "RentoutMovement"("lineItemId");

-- AddForeignKey
ALTER TABLE "RentoutMovement" ADD CONSTRAINT "RentoutMovement_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentoutMovement" ADD CONSTRAINT "RentoutMovement_lineItemId_fkey" FOREIGN KEY ("lineItemId") REFERENCES "RentoutLineItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing orders: record what their status already says, so the new Deliver / Receive tabs match.
INSERT INTO "RentoutMovement" ("rentoutId", "lineItemId", "kind", "qty", "serials", "note", "at")
SELECT li."rentoutId", li."id", 'deliver', li."qty", li."serialNo", 'Recorded from earlier status', COALESCE(r."transportDate", r."rentFrom")
FROM "RentoutLineItem" li JOIN "Rentout" r ON r."id" = li."rentoutId"
WHERE r."type" = 'rentout' AND r."status" IN ('Delivered', 'Ongoing', 'Overdue', 'Completed');

INSERT INTO "RentoutMovement" ("rentoutId", "lineItemId", "kind", "qty", "serials", "condition", "note", "at")
SELECT li."rentoutId", li."id", 'return', li."qty", li."serialNo", 'good', 'Recorded from earlier status', r."rentTo"
FROM "RentoutLineItem" li JOIN "Rentout" r ON r."id" = li."rentoutId"
WHERE r."type" = 'rentout' AND r."status" = 'Completed';
