-- CreateTable
CREATE TABLE "Branch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Category" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'Staff'
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "mobile" TEXT,
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "homeBranchId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Customer_homeBranchId_fkey" FOREIGN KEY ("homeBranchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Asset" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "barcode" TEXT,
    "purchasePriceCents" INTEGER,
    "purchaseDate" DATETIME,
    "unit" TEXT,
    "description" TEXT,
    "brandId" INTEGER,
    "model" TEXT,
    "categoryId" INTEGER,
    "hsnCode" TEXT,
    "depositCents" INTEGER,
    "gstPercentBasisPoints" INTEGER NOT NULL DEFAULT 0,
    "discountType" TEXT,
    "discountValue" INTEGER,
    "noInventoryTracking" BOOLEAN NOT NULL DEFAULT false,
    "enableSerialNumber" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Asset_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Asset_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssetImage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "assetId" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "AssetImage_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CalculationMethod" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "assetId" INTEGER NOT NULL,
    "method" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "priceWithGstCents" INTEGER NOT NULL,
    CONSTRAINT "CalculationMethod_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PackageItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "assetId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "PackageItem_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssetLink" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "assetId" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    CONSTRAINT "AssetLink_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Stock" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "assetId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "underMaintenance" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "Stock_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Stock_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Counter" (
    "scope" TEXT NOT NULL PRIMARY KEY,
    "value" INTEGER NOT NULL DEFAULT 100000
);

-- CreateTable
CREATE TABLE "Rentout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "assignedToId" INTEGER,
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
    CONSTRAINT "Rentout_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Rentout_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rentout_convertedFromId_fkey" FOREIGN KEY ("convertedFromId") REFERENCES "Rentout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RentoutLineItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rentoutId" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "unit" TEXT,
    "transportDate" DATETIME,
    "rentFrom" DATETIME NOT NULL,
    "rentTo" DATETIME NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "branchId" INTEGER NOT NULL,
    "serialNo" TEXT,
    "assetPriceCents" INTEGER NOT NULL,
    "totalPriceCents" INTEGER NOT NULL,
    "depositCents" INTEGER NOT NULL DEFAULT 0,
    "totalDepositCents" INTEGER NOT NULL DEFAULT 0,
    "comment" TEXT,
    CONSTRAINT "RentoutLineItem_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RentoutLineItem_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RentoutLineItem_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RentoutPricing" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rentoutId" TEXT NOT NULL,
    "rentAmountCents" INTEGER NOT NULL DEFAULT 0,
    "discountType" TEXT,
    "discountValue" INTEGER NOT NULL DEFAULT 0,
    "shippingAmountCents" INTEGER NOT NULL DEFAULT 0,
    "labourChargesCents" INTEGER NOT NULL DEFAULT 0,
    "gstEnabled" BOOLEAN NOT NULL DEFAULT true,
    "gstPercentBasisPoints" INTEGER NOT NULL DEFAULT 1800,
    "cgstAmountCents" INTEGER NOT NULL DEFAULT 0,
    "sgstAmountCents" INTEGER NOT NULL DEFAULT 0,
    "roundOffEnabled" BOOLEAN NOT NULL DEFAULT false,
    "roundOffMode" TEXT,
    "totalAmountCents" INTEGER NOT NULL DEFAULT 0,
    "grandTotalCents" INTEGER NOT NULL DEFAULT 0,
    "depositTotalCents" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "RentoutPricing_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rentoutId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "paymentDate" DATETIME NOT NULL,
    "paidBy" TEXT,
    "paymentPurpose" TEXT NOT NULL,
    "paymentMode" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "notes" TEXT,
    "receiptFileUrl" TEXT,
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Payment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME NOT NULL,
    "category" TEXT NOT NULL,
    "userId" INTEGER,
    "amountCents" INTEGER NOT NULL,
    "rentoutId" TEXT,
    CONSTRAINT "Expense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Expense_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "action" TEXT NOT NULL,
    "rentoutId" TEXT NOT NULL,
    "userId" INTEGER,
    "beforeJson" TEXT NOT NULL,
    "afterJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Stock_assetId_branchId_key" ON "Stock"("assetId", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Rentout_convertedFromId_key" ON "Rentout"("convertedFromId");

-- CreateIndex
CREATE UNIQUE INDEX "RentoutPricing_rentoutId_key" ON "RentoutPricing"("rentoutId");
