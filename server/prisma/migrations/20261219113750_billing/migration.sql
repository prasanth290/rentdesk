-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "billingCycle" TEXT,
ADD COLUMN     "billingNotices" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nextCycle" TEXT,
ADD COLUMN     "nextPlan" TEXT,
ADD COLUMN     "paidUntil" TIMESTAMP(3),
ADD COLUMN     "subscriptionId" TEXT,
ADD COLUMN     "subscriptionStatus" TEXT;

-- CreateTable
CREATE TABLE "BillingEvent" (
    "id" SERIAL NOT NULL,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "externalId" TEXT,
    "type" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "invoiceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingEvent_externalId_key" ON "BillingEvent"("externalId");

-- CreateIndex
CREATE INDEX "BillingEvent_organizationId_idx" ON "BillingEvent"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_subscriptionId_key" ON "Organization"("subscriptionId");


-- AeonCare is the product owner's own business: complimentary, never expires.
UPDATE "Organization" SET "plan" = 'free' WHERE "slug" = 'aeoncare';
