-- DropIndex
DROP INDEX "Expense_number_key";

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "numberPrefix" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Expense_organizationId_number_key" ON "Expense"("organizationId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_numberPrefix_key" ON "Organization"("numberPrefix");


-- The original business keeps plain order numbers (R100001…); every other business gets a code on its next order.
UPDATE "Organization" SET "numberPrefix" = '' WHERE "id" = (SELECT MIN("id") FROM "Organization");
