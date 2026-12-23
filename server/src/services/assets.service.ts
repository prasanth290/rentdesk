import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import type { AssetDTO, CalcMethodType, DiscountType } from "@aeoncare/shared";
import { getAvailableQty, getOutByAssetForRange } from "./availability.service.js";

const assetWithRelations = {
  include: {
    brand: true,
    category: true,
    images: { orderBy: { sortOrder: "asc" as const } },
    calculationMethods: true,
    packageItems: true,
    assetLinks: true,
    stocks: { include: { branch: true } },
    lineItems: true,
    attributeValues: { include: { attribute: true }, orderBy: { attribute: { name: "asc" as const } } },
  },
} satisfies Prisma.AssetDefaultArgs;

type AssetWithRelations = Prisma.AssetGetPayload<typeof assetWithRelations>;

export function toAssetDTO(asset: AssetWithRelations, outByAsset: Map<number, number>, branchId?: number): AssetDTO {
  const stocks = branchId ? asset.stocks.filter((s) => s.branchId === branchId) : asset.stocks;
  const totalQuantity = stocks.reduce((sum, s) => sum + s.quantity, 0);
  const underMaintenanceQuantity = stocks.reduce((sum, s) => sum + s.underMaintenance, 0);
  const currentlyOut = outByAsset.get(asset.id) ?? 0;
  const availableQuantity = Math.max(0, totalQuantity - currentlyOut - underMaintenanceQuantity);

  return {
    id: asset.id,
    name: asset.name,
    barcode: asset.barcode,
    purchasePriceCents: asset.purchasePriceCents,
    purchaseDate: asset.purchaseDate ? asset.purchaseDate.toISOString() : null,
    unit: asset.unit,
    description: asset.description,
    brandId: asset.brandId,
    brandName: asset.brand?.name ?? null,
    model: asset.model,
    categoryId: asset.categoryId,
    categoryName: asset.category?.name ?? null,
    hsnCode: asset.hsnCode,
    depositCents: asset.depositCents,
    gstPercentBasisPoints: asset.gstPercentBasisPoints,
    discountType: (asset.discountType as DiscountType | null) ?? null,
    discountValue: asset.discountValue,
    noInventoryTracking: asset.noInventoryTracking,
    enableSerialNumber: asset.enableSerialNumber,
    images: asset.images.map((i) => ({ id: i.id, url: i.url, sortOrder: i.sortOrder })),
    calculationMethods: asset.calculationMethods.map((c) => ({
      id: c.id,
      method: c.method as CalcMethodType,
      priceCents: c.priceCents,
      priceWithGstCents: c.priceWithGstCents,
    })),
    packageItems: asset.packageItems.map((p) => ({ id: p.id, name: p.name, quantity: p.quantity })),
    attributes: asset.attributeValues.map((v) => ({ attributeId: v.attributeId, name: v.attribute.name, value: v.value })),
    assetLinks: asset.assetLinks.map((l) => ({ id: l.id, label: l.label, url: l.url })),
    stocks: asset.stocks.map((s) => ({
      branchId: s.branchId,
      branchName: s.branch.name,
      quantity: s.quantity,
      underMaintenance: s.underMaintenance,
    })),
    totalQuantity,
    availableQuantity,
    underMaintenanceQuantity,
    totalRentals: asset.lineItems.length,
  };
}

export const assetInclude = assetWithRelations;

export interface AvailableAssetsFilters {
  branchId: number;
  rentFrom: Date;
  rentTo: Date;
  categoryId?: number;
}

/**
 * Backs `GET /assets/available` — the Rentout/Quotation asset picker's source of truth.
 * Lists every asset: units free at the order's branch, plus units free at the business's other
 * branches (a line can come from another branch), so stock kept elsewhere never looks like 0.
 */
export async function listAvailableAssets(filters: AvailableAssetsFilters) {
  const assets = await prisma.asset.findMany({
    where: { ...(filters.categoryId ? { categoryId: filters.categoryId } : {}) },
    ...assetWithRelations,
    orderBy: { name: "asc" },
  });

  const results = [];
  for (const asset of assets) {
    if (asset.noInventoryTracking) {
      results.push({ asset: toAssetDTO(asset, new Map(), filters.branchId), availableQty: 999999, elsewhere: [], inStock: true });
      continue;
    }
    const here = asset.stocks.some((s) => s.branchId === filters.branchId && s.quantity > 0)
      ? await getAvailableQty(asset.id, filters.branchId, filters.rentFrom, filters.rentTo)
      : 0;
    const elsewhere = [];
    for (const s of asset.stocks) {
      if (s.branchId === filters.branchId || s.quantity <= 0) continue;
      const free = await getAvailableQty(asset.id, s.branchId, filters.rentFrom, filters.rentTo);
      if (free > 0) elsewhere.push({ branchId: s.branchId, branchName: s.branch.name, availableQty: free });
    }
    results.push({
      asset: toAssetDTO(asset, new Map(), filters.branchId),
      availableQty: here,
      elsewhere,
      inStock: asset.stocks.some((s) => s.quantity > 0),
    });
  }
  return results;
}

export { getOutByAssetForRange };
