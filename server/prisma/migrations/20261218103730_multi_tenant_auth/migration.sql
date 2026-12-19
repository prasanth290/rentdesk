-- CreateTable
CREATE TABLE "Organization" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "industry" TEXT NOT NULL DEFAULT 'general',
    "logoUrl" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'trial',
    "trialEndsAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuthToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AdjustmentOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "adjustmentDate" DATETIME NOT NULL,
    "branchId" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "sourceRefId" TEXT,
    "reason" TEXT,
    "notes" TEXT,
    "createdById" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'approved',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdjustmentOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AdjustmentOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AdjustmentOrder" ("adjustmentDate", "branchId", "createdAt", "createdById", "id", "notes", "reason", "source", "sourceRefId", "status") SELECT "adjustmentDate", "branchId", "createdAt", "createdById", "id", "notes", "reason", "source", "sourceRefId", "status" FROM "AdjustmentOrder";
DROP TABLE "AdjustmentOrder";
ALTER TABLE "new_AdjustmentOrder" RENAME TO "AdjustmentOrder";
CREATE INDEX "AdjustmentOrder_organizationId_idx" ON "AdjustmentOrder"("organizationId");
CREATE TABLE "new_Asset" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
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
    "lowStockThreshold" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Asset_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Asset_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Asset" ("barcode", "brandId", "categoryId", "createdAt", "depositCents", "description", "discountType", "discountValue", "enableSerialNumber", "gstPercentBasisPoints", "hsnCode", "id", "lowStockThreshold", "model", "name", "noInventoryTracking", "purchaseDate", "purchasePriceCents", "unit", "updatedAt") SELECT "barcode", "brandId", "categoryId", "createdAt", "depositCents", "description", "discountType", "discountValue", "enableSerialNumber", "gstPercentBasisPoints", "hsnCode", "id", "lowStockThreshold", "model", "name", "noInventoryTracking", "purchaseDate", "purchasePriceCents", "unit", "updatedAt" FROM "Asset";
DROP TABLE "Asset";
ALTER TABLE "new_Asset" RENAME TO "Asset";
CREATE INDEX "Asset_organizationId_idx" ON "Asset"("organizationId");
CREATE TABLE "new_AuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "action" TEXT NOT NULL,
    "rentoutId" TEXT NOT NULL,
    "userId" INTEGER,
    "beforeJson" TEXT NOT NULL,
    "afterJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_AuditLog" ("action", "afterJson", "beforeJson", "createdAt", "id", "rentoutId", "userId") SELECT "action", "afterJson", "beforeJson", "createdAt", "id", "rentoutId", "userId" FROM "AuditLog";
DROP TABLE "AuditLog";
ALTER TABLE "new_AuditLog" RENAME TO "AuditLog";
CREATE INDEX "AuditLog_organizationId_idx" ON "AuditLog"("organizationId");
CREATE TABLE "new_Branch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL
);
INSERT INTO "new_Branch" ("id", "name") SELECT "id", "name" FROM "Branch";
DROP TABLE "Branch";
ALTER TABLE "new_Branch" RENAME TO "Branch";
CREATE INDEX "Branch_organizationId_idx" ON "Branch"("organizationId");
CREATE TABLE "new_Brand" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL
);
INSERT INTO "new_Brand" ("id", "name") SELECT "id", "name" FROM "Brand";
DROP TABLE "Brand";
ALTER TABLE "new_Brand" RENAME TO "Brand";
CREATE INDEX "Brand_organizationId_idx" ON "Brand"("organizationId");
CREATE TABLE "new_Category" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL
);
INSERT INTO "new_Category" ("id", "name") SELECT "id", "name" FROM "Category";
DROP TABLE "Category";
ALTER TABLE "new_Category" RENAME TO "Category";
CREATE INDEX "Category_organizationId_idx" ON "Category"("organizationId");
CREATE TABLE "new_Customer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "customerType" TEXT NOT NULL DEFAULT 'individual',
    "name" TEXT NOT NULL,
    "mobile" TEXT,
    "alternateMobile1" TEXT,
    "alternateMobile2" TEXT,
    "email" TEXT,
    "dateOfBirth" DATETIME,
    "customerCategoryId" INTEGER,
    "customerImageUrl" TEXT,
    "gstNumber" TEXT,
    "aadhaarNumber" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "signatureUrl" TEXT,
    "homeBranchId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Customer_customerCategoryId_fkey" FOREIGN KEY ("customerCategoryId") REFERENCES "CustomerCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Customer_homeBranchId_fkey" FOREIGN KEY ("homeBranchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Customer" ("aadhaarNumber", "alternateMobile1", "alternateMobile2", "createdAt", "customerCategoryId", "customerImageUrl", "customerType", "dateOfBirth", "email", "gstNumber", "homeBranchId", "id", "isActive", "mobile", "name", "signatureUrl", "verified") SELECT "aadhaarNumber", "alternateMobile1", "alternateMobile2", "createdAt", "customerCategoryId", "customerImageUrl", "customerType", "dateOfBirth", "email", "gstNumber", "homeBranchId", "id", "isActive", "mobile", "name", "signatureUrl", "verified" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE INDEX "Customer_organizationId_idx" ON "Customer"("organizationId");
CREATE TABLE "new_CustomerCategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL
);
INSERT INTO "new_CustomerCategory" ("id", "name") SELECT "id", "name" FROM "CustomerCategory";
DROP TABLE "CustomerCategory";
ALTER TABLE "new_CustomerCategory" RENAME TO "CustomerCategory";
CREATE INDEX "CustomerCategory_organizationId_idx" ON "CustomerCategory"("organizationId");
CREATE TABLE "new_Expense" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "number" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "expenseDate" DATETIME NOT NULL,
    "expenseType" TEXT NOT NULL DEFAULT 'global',
    "categoryId" INTEGER,
    "userId" INTEGER,
    "amountCents" INTEGER NOT NULL,
    "notes" TEXT,
    "rentoutId" TEXT,
    CONSTRAINT "Expense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Expense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Expense_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Expense" ("amountCents", "categoryId", "expenseDate", "expenseType", "id", "notes", "number", "rentoutId", "title", "userId") SELECT "amountCents", "categoryId", "expenseDate", "expenseType", "id", "notes", "number", "rentoutId", "title", "userId" FROM "Expense";
DROP TABLE "Expense";
ALTER TABLE "new_Expense" RENAME TO "Expense";
CREATE UNIQUE INDEX "Expense_number_key" ON "Expense"("number");
CREATE INDEX "Expense_organizationId_idx" ON "Expense"("organizationId");
CREATE TABLE "new_ExpenseCategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL
);
INSERT INTO "new_ExpenseCategory" ("id", "name") SELECT "id", "name" FROM "ExpenseCategory";
DROP TABLE "ExpenseCategory";
ALTER TABLE "new_ExpenseCategory" RENAME TO "ExpenseCategory";
CREATE INDEX "ExpenseCategory_organizationId_idx" ON "ExpenseCategory"("organizationId");
CREATE TABLE "new_Notification" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "relatedRentoutId" TEXT,
    "relatedCustomerId" INTEGER,
    "relatedPaymentId" INTEGER,
    "triggeredById" INTEGER,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_relatedRentoutId_fkey" FOREIGN KEY ("relatedRentoutId") REFERENCES "Rentout" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Notification_relatedCustomerId_fkey" FOREIGN KEY ("relatedCustomerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Notification_relatedPaymentId_fkey" FOREIGN KEY ("relatedPaymentId") REFERENCES "Payment" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Notification_triggeredById_fkey" FOREIGN KEY ("triggeredById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Notification" ("category", "createdAt", "description", "id", "read", "readAt", "relatedCustomerId", "relatedPaymentId", "relatedRentoutId", "title", "triggeredById", "type") SELECT "category", "createdAt", "description", "id", "read", "readAt", "relatedCustomerId", "relatedPaymentId", "relatedRentoutId", "title", "triggeredById", "type" FROM "Notification";
DROP TABLE "Notification";
ALTER TABLE "new_Notification" RENAME TO "Notification";
CREATE INDEX "Notification_organizationId_idx" ON "Notification"("organizationId");
CREATE TABLE "new_Payment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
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
INSERT INTO "new_Payment" ("amountCents", "createdAt", "createdById", "id", "notes", "paidBy", "paymentDate", "paymentMode", "paymentPurpose", "receiptFileUrl", "referenceNumber", "rentoutId") SELECT "amountCents", "createdAt", "createdById", "id", "notes", "paidBy", "paymentDate", "paymentMode", "paymentPurpose", "receiptFileUrl", "referenceNumber", "rentoutId" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE INDEX "Payment_organizationId_idx" ON "Payment"("organizationId");
CREATE TABLE "new_PurchaseOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "supplierId" INTEGER NOT NULL,
    "orderDate" DATETIME NOT NULL,
    "expectedDelivery" DATETIME,
    "branchId" INTEGER NOT NULL,
    "responsibleId" INTEGER,
    "gstPercentBasisPoints" INTEGER NOT NULL DEFAULT 0,
    "shippingAmountCents" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "termsAndConditions" TEXT,
    "subtotalCents" INTEGER NOT NULL DEFAULT 0,
    "grandTotalCents" INTEGER NOT NULL DEFAULT 0,
    "paidAmountCents" INTEGER NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'unpaid',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PurchaseOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PurchaseOrder_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_PurchaseOrder" ("branchId", "createdAt", "expectedDelivery", "grandTotalCents", "gstPercentBasisPoints", "id", "notes", "orderDate", "paidAmountCents", "paymentStatus", "responsibleId", "shippingAmountCents", "status", "subtotalCents", "supplierId", "termsAndConditions") SELECT "branchId", "createdAt", "expectedDelivery", "grandTotalCents", "gstPercentBasisPoints", "id", "notes", "orderDate", "paidAmountCents", "paymentStatus", "responsibleId", "shippingAmountCents", "status", "subtotalCents", "supplierId", "termsAndConditions" FROM "PurchaseOrder";
DROP TABLE "PurchaseOrder";
ALTER TABLE "new_PurchaseOrder" RENAME TO "PurchaseOrder";
CREATE INDEX "PurchaseOrder_organizationId_idx" ON "PurchaseOrder"("organizationId");
CREATE TABLE "new_Rentout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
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
INSERT INTO "new_Rentout" ("assignedToId", "billingAddress", "bookingDate", "branchId", "convertedFromId", "createdAt", "createdById", "customerId", "id", "notes", "orderSource", "referralPerson", "rentFrom", "rentTo", "rentalDurationUnit", "rentalDurationValue", "rentalPurpose", "rentoutMethod", "shippingAddress", "sourceCode", "status", "termsTemplate", "transportDate", "transportType", "type", "updatedAt") SELECT "assignedToId", "billingAddress", "bookingDate", "branchId", "convertedFromId", "createdAt", "createdById", "customerId", "id", "notes", "orderSource", "referralPerson", "rentFrom", "rentTo", "rentalDurationUnit", "rentalDurationValue", "rentalPurpose", "rentoutMethod", "shippingAddress", "sourceCode", "status", "termsTemplate", "transportDate", "transportType", "type", "updatedAt" FROM "Rentout";
DROP TABLE "Rentout";
ALTER TABLE "new_Rentout" RENAME TO "Rentout";
CREATE UNIQUE INDEX "Rentout_convertedFromId_key" ON "Rentout"("convertedFromId");
CREATE INDEX "Rentout_organizationId_idx" ON "Rentout"("organizationId");
CREATE TABLE "new_ReturnOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "returnDate" DATETIME NOT NULL,
    "supplierId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "purchaseOrderId" TEXT,
    "reason" TEXT NOT NULL,
    "gstPercentBasisPoints" INTEGER NOT NULL DEFAULT 0,
    "shippingAmountCents" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "subtotalCents" INTEGER NOT NULL DEFAULT 0,
    "grandTotalCents" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReturnOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReturnOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReturnOrder_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ReturnOrder" ("branchId", "createdAt", "grandTotalCents", "gstPercentBasisPoints", "id", "notes", "purchaseOrderId", "reason", "returnDate", "shippingAmountCents", "status", "subtotalCents", "supplierId") SELECT "branchId", "createdAt", "grandTotalCents", "gstPercentBasisPoints", "id", "notes", "purchaseOrderId", "reason", "returnDate", "shippingAmountCents", "status", "subtotalCents", "supplierId" FROM "ReturnOrder";
DROP TABLE "ReturnOrder";
ALTER TABLE "new_ReturnOrder" RENAME TO "ReturnOrder";
CREATE INDEX "ReturnOrder_organizationId_idx" ON "ReturnOrder"("organizationId");
CREATE TABLE "new_Supplier" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL,
    "contactInfo" TEXT
);
INSERT INTO "new_Supplier" ("contactInfo", "id", "name") SELECT "contactInfo", "id", "name" FROM "Supplier";
DROP TABLE "Supplier";
ALTER TABLE "new_Supplier" RENAME TO "Supplier";
CREATE INDEX "Supplier_organizationId_idx" ON "Supplier"("organizationId");
CREATE TABLE "new_Task" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "dueDate" DATETIME,
    "assignedToId" INTEGER,
    "createdById" INTEGER,
    "rentoutId" TEXT,
    "branchId" INTEGER,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Task_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Task_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Task_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Task_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Task" ("assignedToId", "branchId", "completedAt", "createdAt", "createdById", "description", "dueDate", "id", "priority", "rentoutId", "status", "title", "updatedAt") SELECT "assignedToId", "branchId", "completedAt", "createdAt", "createdById", "description", "dueDate", "id", "priority", "rentoutId", "status", "title", "updatedAt" FROM "Task";
DROP TABLE "Task";
ALTER TABLE "new_Task" RENAME TO "Task";
CREATE INDEX "Task_dueDate_idx" ON "Task"("dueDate");
CREATE INDEX "Task_status_idx" ON "Task"("status");
CREATE INDEX "Task_organizationId_idx" ON "Task"("organizationId");
CREATE TABLE "new_TransferOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "orderDate" DATETIME NOT NULL,
    "deliveryDate" DATETIME,
    "receiveDate" DATETIME,
    "fromBranchId" INTEGER NOT NULL,
    "fromBranchResponsibleId" INTEGER,
    "toBranchId" INTEGER NOT NULL,
    "toBranchResponsibleId" INTEGER,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TransferOrder_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TransferOrder_fromBranchResponsibleId_fkey" FOREIGN KEY ("fromBranchResponsibleId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TransferOrder_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TransferOrder_toBranchResponsibleId_fkey" FOREIGN KEY ("toBranchResponsibleId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_TransferOrder" ("createdAt", "deliveryDate", "fromBranchId", "fromBranchResponsibleId", "id", "notes", "orderDate", "receiveDate", "status", "toBranchId", "toBranchResponsibleId") SELECT "createdAt", "deliveryDate", "fromBranchId", "fromBranchResponsibleId", "id", "notes", "orderDate", "receiveDate", "status", "toBranchId", "toBranchResponsibleId" FROM "TransferOrder";
DROP TABLE "TransferOrder";
ALTER TABLE "new_TransferOrder" RENAME TO "TransferOrder";
CREATE INDEX "TransferOrder_organizationId_idx" ON "TransferOrder"("organizationId");
CREATE TABLE "new_User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'staff',
    "email" TEXT,
    "passwordHash" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME
);
INSERT INTO "new_User" ("id", "name", "role") SELECT "id", "name", "role" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_organizationId_idx" ON "User"("organizationId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "AuthToken_userId_idx" ON "AuthToken"("userId");

-- ---------------------------------------------------------------------------
-- Data: existing single-business data becomes organisation 1 (AeonCare).
-- ---------------------------------------------------------------------------
INSERT INTO "Organization" ("id", "name", "slug", "industry", "plan") VALUES (1, 'AeonCare', 'aeoncare', 'medical', 'trial');
UPDATE "Branch" SET "organizationId" = 1;
UPDATE "Category" SET "organizationId" = 1;
UPDATE "Brand" SET "organizationId" = 1;
UPDATE "User" SET "organizationId" = 1;
UPDATE "CustomerCategory" SET "organizationId" = 1;
UPDATE "Customer" SET "organizationId" = 1;
UPDATE "Asset" SET "organizationId" = 1;
UPDATE "Supplier" SET "organizationId" = 1;
UPDATE "AdjustmentOrder" SET "organizationId" = 1;
UPDATE "TransferOrder" SET "organizationId" = 1;
UPDATE "PurchaseOrder" SET "organizationId" = 1;
UPDATE "ReturnOrder" SET "organizationId" = 1;
UPDATE "Rentout" SET "organizationId" = 1;
UPDATE "Payment" SET "organizationId" = 1;
UPDATE "ExpenseCategory" SET "organizationId" = 1;
UPDATE "Expense" SET "organizationId" = 1;
UPDATE "Notification" SET "organizationId" = 1;
UPDATE "AuditLog" SET "organizationId" = 1;
UPDATE "Task" SET "organizationId" = 1;

-- Free-text job titles become permission roles. Nobody has a login yet: the owner account is
-- created through the one-time setup link the server prints on start-up.
UPDATE "User" SET "role" = CASE
  WHEN lower("role") LIKE '%admin%' THEN 'admin'
  WHEN lower("role") LIKE '%manager%' OR lower("role") LIKE '%account%' THEN 'manager'
  WHEN lower("role") LIKE '%driver%' OR lower("role") LIKE '%delivery%' THEN 'driver'
  ELSE 'staff'
END;
