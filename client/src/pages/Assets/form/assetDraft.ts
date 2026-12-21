/** Rupee-space editing model for an asset, and conversion to/from the API shape. */
import type {
  AssetDTO,
  AssetLinkDTO,
  CalcMethodType,
  DiscountType,
  PackageItemDTO,
} from "@aeoncare/shared";
import { fromBasisPoints, fromCents, toBasisPoints, toCents } from "@aeoncare/shared";

export interface StockDraft {
  branchId: number;
  quantity: number;
  underMaintenance: number;
}

/** Rupee-space draft counterpart of CalculationMethodDTO (which is cents-based on the wire). */
export interface DraftCalculationMethod {
  method: CalcMethodType;
  price: number;
  priceWithGst: number;
}

export interface AssetDraft {
  id?: number;
  name: string;
  barcode: string;
  purchasePrice: string;
  purchaseDate: string;
  unit: string;
  description: string;
  brandId: number | "";
  model: string;
  categoryId: number | "";
  hsnCode: string;
  deposit: string;
  gstPercent: number;
  discountType: DiscountType | "";
  discountValue: string;
  noInventoryTracking: boolean;
  enableSerialNumber: boolean;
  calculationMethods: DraftCalculationMethod[];
  stocks: StockDraft[];
  images: { url: string; sortOrder: number }[];
  packageItems: PackageItemDTO[];
  assetLinks: AssetLinkDTO[];
  /** Custom attribute values by attribute id (Settings → Attributes). */
  attributes: Record<number, string>;
}

export const EMPTY_DRAFT: AssetDraft = {
  name: "",
  barcode: "",
  purchasePrice: "",
  purchaseDate: "",
  unit: "Piece",
  description: "",
  brandId: "",
  model: "",
  categoryId: "",
  hsnCode: "",
  deposit: "",
  gstPercent: 18,
  discountType: "",
  discountValue: "",
  noInventoryTracking: false,
  enableSerialNumber: false,
  calculationMethods: [],
  stocks: [],
  images: [],
  packageItems: [],
  assetLinks: [],
  attributes: {},
};

export function draftFromAsset(asset: AssetDTO): AssetDraft {
  return {
    id: asset.id,
    name: asset.name,
    barcode: asset.barcode ?? "",
    purchasePrice: asset.purchasePriceCents != null ? fromCents(asset.purchasePriceCents).toString() : "",
    purchaseDate: asset.purchaseDate ? asset.purchaseDate.slice(0, 10) : "",
    unit: asset.unit ?? "Piece",
    description: asset.description ?? "",
    brandId: asset.brandId ?? "",
    model: asset.model ?? "",
    categoryId: asset.categoryId ?? "",
    hsnCode: asset.hsnCode ?? "",
    deposit: asset.depositCents != null ? fromCents(asset.depositCents).toString() : "",
    gstPercent: fromBasisPoints(asset.gstPercentBasisPoints),
    discountType: asset.discountType ?? "",
    discountValue:
      asset.discountValue == null
        ? ""
        : asset.discountType === "PERCENT"
          ? fromBasisPoints(asset.discountValue).toString()
          : fromCents(asset.discountValue).toString(),
    noInventoryTracking: asset.noInventoryTracking,
    enableSerialNumber: asset.enableSerialNumber,
    calculationMethods: asset.calculationMethods.map((m) => ({
      method: m.method,
      price: fromCents(m.priceCents),
      priceWithGst: fromCents(m.priceWithGstCents),
    })),
    stocks: asset.stocks.map((s) => ({ branchId: s.branchId, quantity: s.quantity, underMaintenance: s.underMaintenance ?? 0 })),
    images: asset.images.map((i) => ({ url: i.url, sortOrder: i.sortOrder })),
    packageItems: asset.packageItems,
    assetLinks: asset.assetLinks,
    attributes: Object.fromEntries((asset.attributes ?? []).map((a) => [a.attributeId, a.value])),
  };
}


export function toPayload(draft: AssetDraft) {
  return {
    name: draft.name,
    barcode: draft.barcode || null,
    purchasePriceCents: draft.purchasePrice ? toCents(Number(draft.purchasePrice)) : null,
    purchaseDate: draft.purchaseDate || null,
    unit: draft.unit || null,
    description: draft.description || null,
    brandId: draft.brandId === "" ? null : draft.brandId,
    model: draft.model || null,
    categoryId: draft.categoryId === "" ? null : draft.categoryId,
    hsnCode: draft.hsnCode || null,
    depositCents: draft.deposit ? toCents(Number(draft.deposit)) : null,
    gstPercentBasisPoints: toBasisPoints(draft.gstPercent),
    discountType: draft.discountType || null,
    discountValue: !draft.discountType || !draft.discountValue
      ? null
      : draft.discountType === "PERCENT"
        ? toBasisPoints(Number(draft.discountValue))
        : toCents(Number(draft.discountValue)),
    noInventoryTracking: draft.noInventoryTracking,
    enableSerialNumber: draft.enableSerialNumber,
    images: draft.images,
    calculationMethods: draft.calculationMethods.map((m) => ({
      method: m.method,
      priceCents: toCents(m.price),
      priceWithGstCents: toCents(m.priceWithGst),
    })),
    packageItems: draft.packageItems,
    assetLinks: draft.assetLinks,
    stocks: draft.stocks,
    attributes: Object.entries(draft.attributes)
      .map(([attributeId, value]) => ({ attributeId: Number(attributeId), value: value.trim() }))
      .filter((a) => a.value),
  };
}
