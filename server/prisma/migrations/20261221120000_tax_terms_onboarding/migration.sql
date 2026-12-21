-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "documentsSetupAt" TIMESTAMP(3),
ADD COLUMN     "onboardingDismissedAt" TIMESTAMP(3),
ADD COLUMN     "taxEnabledDefault" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "taxRateBpDefault" INTEGER NOT NULL DEFAULT 1800,
ADD COLUMN     "termsInvoice" TEXT,
ADD COLUMN     "termsQuotation" TEXT,
ADD COLUMN     "termsReceipt" TEXT;

