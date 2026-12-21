-- CreateTable
CREATE TABLE "ListItem" (
    "id" SERIAL NOT NULL,
    "organizationId" INTEGER NOT NULL DEFAULT 0,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetAttributeValue" (
    "id" SERIAL NOT NULL,
    "assetId" INTEGER NOT NULL,
    "attributeId" INTEGER NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "AssetAttributeValue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ListItem_organizationId_kind_idx" ON "ListItem"("organizationId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "ListItem_organizationId_kind_name_key" ON "ListItem"("organizationId", "kind", "name");

-- CreateIndex
CREATE INDEX "AssetAttributeValue_attributeId_idx" ON "AssetAttributeValue"("attributeId");

-- CreateIndex
CREATE UNIQUE INDEX "AssetAttributeValue_assetId_attributeId_key" ON "AssetAttributeValue"("assetId", "attributeId");

-- AddForeignKey
ALTER TABLE "AssetAttributeValue" ADD CONSTRAINT "AssetAttributeValue_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetAttributeValue" ADD CONSTRAINT "AssetAttributeValue_attributeId_fkey" FOREIGN KEY ("attributeId") REFERENCES "ListItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Starter lists for every existing business (new businesses get them at signup).
INSERT INTO "ListItem" ("organizationId", "kind", "name")
SELECT o."id", d."kind", d."name"
FROM "Organization" o
CROSS JOIN (VALUES
  ('units', 'Piece'), ('units', 'Set'), ('units', 'Pair'), ('units', 'Box'), ('units', 'Unit'), ('units', 'Kg'), ('units', 'Litre'),
  ('address-types', 'Home'), ('address-types', 'Office'), ('address-types', 'Site'), ('address-types', 'Other'),
  ('transport-types', 'Delivery'), ('transport-types', 'Customer Pickup'),
  ('sources', 'Walk-in'), ('sources', 'Phone call'), ('sources', 'Website'), ('sources', 'Referral'), ('sources', 'Social media')
) AS d("kind", "name")
ON CONFLICT DO NOTHING;

-- Values already typed on existing records, so nothing in use is missing from the lists.
INSERT INTO "ListItem" ("organizationId", "kind", "name")
SELECT DISTINCT "organizationId", 'units', TRIM("unit") FROM "Asset" WHERE "unit" IS NOT NULL AND TRIM("unit") <> ''
ON CONFLICT DO NOTHING;
INSERT INTO "ListItem" ("organizationId", "kind", "name")
SELECT DISTINCT "organizationId", 'models', TRIM("model") FROM "Asset" WHERE "model" IS NOT NULL AND TRIM("model") <> ''
ON CONFLICT DO NOTHING;
INSERT INTO "ListItem" ("organizationId", "kind", "name")
SELECT DISTINCT c."organizationId", 'address-types', TRIM(a."addressType")
FROM "CustomerAddress" a JOIN "Customer" c ON c."id" = a."customerId"
WHERE a."addressType" IS NOT NULL AND TRIM(a."addressType") <> ''
ON CONFLICT DO NOTHING;
INSERT INTO "ListItem" ("organizationId", "kind", "name")
SELECT DISTINCT "organizationId", 'transport-types', TRIM("transportType") FROM "Rentout" WHERE "transportType" IS NOT NULL AND TRIM("transportType") <> ''
ON CONFLICT DO NOTHING;
INSERT INTO "ListItem" ("organizationId", "kind", "name")
SELECT DISTINCT "organizationId", 'sources', TRIM("sourceCode") FROM "Rentout" WHERE "sourceCode" IS NOT NULL AND TRIM("sourceCode") <> ''
ON CONFLICT DO NOTHING;
