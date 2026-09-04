import { z } from "zod";

export const supplierInputSchema = z.object({
  name: z.string().min(1),
  contactInfo: z.string().nullable().optional(),
});

export const stockOverviewQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
  categoryId: z.coerce.number().int().optional(),
  q: z.string().optional(),
  lowStock: z.coerce.boolean().optional(),
});

export const inventorySummaryQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
});

export const serialNumberQuerySchema = z.object({
  assetId: z.coerce.number().int().optional(),
  branchId: z.coerce.number().int().optional(),
  status: z.enum(["available", "out"]).optional(),
});

const adjustmentItemSchema = z.object({
  assetId: z.coerce.number().int(),
  quantity: z.coerce.number().int(),
  serials: z.array(z.string()).optional(),
});

export const adjustmentOrderQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
  source: z.string().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
});

export const adjustmentOrderInputSchema = z.object({
  adjustmentDate: z.string(),
  branchId: z.coerce.number().int(),
  reason: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdById: z.coerce.number().int().nullable().optional(),
  status: z.enum(["draft", "approved"]).optional(),
  items: z.array(adjustmentItemSchema).min(1),
});

export const adjustmentOrderUpdateSchema = z.object({
  reason: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(["draft", "approved"]).optional(),
});

const transferItemSchema = z.object({
  assetId: z.coerce.number().int(),
  transferQty: z.coerce.number().int().positive(),
});

export const transferOrderQuerySchema = z.object({
  fromBranchId: z.coerce.number().int().optional(),
  toBranchId: z.coerce.number().int().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
});

export const transferOrderInputSchema = z.object({
  orderDate: z.string(),
  deliveryDate: z.string().nullable().optional(),
  receiveDate: z.string().nullable().optional(),
  fromBranchId: z.coerce.number().int(),
  fromBranchResponsibleId: z.coerce.number().int().nullable().optional(),
  toBranchId: z.coerce.number().int(),
  toBranchResponsibleId: z.coerce.number().int().nullable().optional(),
  notes: z.string().nullable().optional(),
  items: z.array(transferItemSchema).min(1),
});

export const transferOrderUpdateSchema = z.object({
  deliveryDate: z.string().nullable().optional(),
  receiveDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  items: z
    .array(
      z.object({
        id: z.coerce.number().int(),
        deliveredQty: z.coerce.number().int().optional(),
        receivedQty: z.coerce.number().int().optional(),
      }),
    )
    .optional(),
});

const purchaseOrderItemSchema = z.object({
  assetId: z.coerce.number().int(),
  qty: z.coerce.number().int().positive(),
  unitPriceCents: z.coerce.number().int().nonnegative(),
  discountCents: z.coerce.number().int().nonnegative().optional(),
});

export const purchaseOrderQuerySchema = z.object({
  supplierId: z.coerce.number().int().optional(),
  status: z.string().optional(),
  paymentStatus: z.string().optional(),
  q: z.string().optional(),
});

export const purchaseOrderInputSchema = z.object({
  supplierId: z.coerce.number().int(),
  orderDate: z.string(),
  expectedDelivery: z.string().nullable().optional(),
  branchId: z.coerce.number().int(),
  responsibleId: z.coerce.number().int().nullable().optional(),
  gstPercentBasisPoints: z.coerce.number().int().nonnegative().optional(),
  shippingAmountCents: z.coerce.number().int().nonnegative().optional(),
  notes: z.string().nullable().optional(),
  termsAndConditions: z.string().nullable().optional(),
  items: z.array(purchaseOrderItemSchema).min(1),
});

export const purchaseOrderUpdateSchema = z.object({
  expectedDelivery: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(["draft", "ordered", "cancelled"]).optional(),
  items: z.array(z.object({ id: z.coerce.number().int(), receivedQty: z.coerce.number().int().nonnegative() })).optional(),
});

export const purchaseOrderPaymentInputSchema = z.object({
  amountCents: z.coerce.number().int().positive(),
  paymentDate: z.string(),
  paymentMode: z.string(),
  referenceNumber: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const returnOrderItemSchema = z.object({
  assetId: z.coerce.number().int(),
  returnQty: z.coerce.number().int().positive(),
  serialNumber: z.string().nullable().optional(),
  unitPriceCents: z.coerce.number().int().nonnegative(),
});

export const returnOrderQuerySchema = z.object({
  supplierId: z.coerce.number().int().optional(),
  purchaseOrderId: z.string().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
});

export const returnOrderInputSchema = z.object({
  returnDate: z.string(),
  supplierId: z.coerce.number().int(),
  branchId: z.coerce.number().int(),
  purchaseOrderId: z.string().nullable().optional(),
  reason: z.string().min(1),
  gstPercentBasisPoints: z.coerce.number().int().nonnegative().optional(),
  shippingAmountCents: z.coerce.number().int().nonnegative().optional(),
  notes: z.string().nullable().optional(),
  items: z.array(returnOrderItemSchema).min(1),
});

export const returnOrderUpdateSchema = z.object({
  notes: z.string().nullable().optional(),
  status: z.enum(["submitted", "completed"]).optional(),
});
