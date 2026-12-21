import { z } from "zod";
import { CALC_METHODS, DISCOUNT_TYPES } from "@aeoncare/shared";

export const calculationMethodSchema = z.object({
  method: z.enum(CALC_METHODS),
  priceCents: z.number().int().nonnegative(),
  priceWithGstCents: z.number().int().nonnegative(),
});

export const packageItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().int().positive().default(1),
});

export const assetLinkSchema = z.object({
  label: z.string().min(1),
  url: z.string().min(1),
});

export const stockInputSchema = z.object({
  branchId: z.number().int(),
  quantity: z.number().int().nonnegative(),
  underMaintenance: z.number().int().nonnegative().default(0),
}).refine((s) => s.underMaintenance <= s.quantity, { message: "Units in repair can't be more than the quantity", path: ["underMaintenance"] });

export const assetInputSchema = z.object({
  name: z.string().min(1, "Name is required"),
  barcode: z.string().nullable().optional(),
  purchasePriceCents: z.number().int().nullable().optional(),
  purchaseDate: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  brandId: z.number().int().nullable().optional(),
  model: z.string().nullable().optional(),
  categoryId: z.number().int().nullable().optional(),
  hsnCode: z.string().nullable().optional(),
  depositCents: z.number().int().nullable().optional(),
  gstPercentBasisPoints: z.number().int().min(0).max(10000).default(0),
  discountType: z.enum(DISCOUNT_TYPES).nullable().optional(),
  discountValue: z.number().int().nullable().optional(),
  noInventoryTracking: z.boolean().default(false),
  enableSerialNumber: z.boolean().default(false),
  images: z.array(z.object({ url: z.string(), sortOrder: z.number().default(0) })).default([]),
  calculationMethods: z.array(calculationMethodSchema).default([]),
  packageItems: z.array(packageItemSchema).default([]),
  assetLinks: z.array(assetLinkSchema).default([]),
  stocks: z.array(stockInputSchema).default([]),
  /** Custom attribute values; an empty value removes it. */
  attributes: z.array(z.object({ attributeId: z.number().int(), value: z.string().trim().max(200) })).default([]),
});

export type AssetInput = z.infer<typeof assetInputSchema>;

export const assetQuerySchema = z.object({
  search: z.string().optional(),
  categoryId: z.coerce.number().int().optional(),
  branchId: z.coerce.number().int().optional(),
  availability: z.enum(["available", "full"]).optional(),
});

export const availableAssetsQuerySchema = z.object({
  branchId: z.coerce.number().int(),
  rentFrom: z.string(),
  rentTo: z.string(),
  categoryId: z.coerce.number().int().optional(),
});
