import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { nextInventoryOrderId } from "./numbering.service.js";
import { createSystemAdjustment } from "./adjustmentOrders.service.js";
import { computePricing } from "@aeoncare/shared";
import type { ReturnOrderDTO, ReturnOrderStatus } from "@aeoncare/shared";

const returnOrderWithRelations = {
  include: { supplier: true, branch: true, items: { include: { asset: true } } },
} satisfies Prisma.ReturnOrderDefaultArgs;

type ReturnOrderWithRelations = Prisma.ReturnOrderGetPayload<typeof returnOrderWithRelations>;

function toReturnOrderDTO(o: ReturnOrderWithRelations): ReturnOrderDTO {
  return {
    id: o.id,
    returnDate: o.returnDate.toISOString(),
    supplierId: o.supplierId,
    supplierName: o.supplier.name,
    branchId: o.branchId,
    branchName: o.branch.name,
    purchaseOrderId: o.purchaseOrderId,
    reason: o.reason,
    gstPercentBasisPoints: o.gstPercentBasisPoints,
    shippingAmountCents: o.shippingAmountCents,
    notes: o.notes,
    subtotalCents: o.subtotalCents,
    grandTotalCents: o.grandTotalCents,
    status: o.status as ReturnOrderStatus,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      assetId: i.assetId,
      assetName: i.asset.name,
      returnQty: i.returnQty,
      serialNumber: i.serialNumber,
      unitPriceCents: i.unitPriceCents,
      totalCents: i.totalCents,
    })),
  };
}

export interface ReturnOrderListFilters {
  supplierId?: number;
  purchaseOrderId?: string;
  status?: string;
  q?: string;
}

export async function listReturnOrders(filters: ReturnOrderListFilters): Promise<ReturnOrderDTO[]> {
  const orders = await prisma.returnOrder.findMany({
    where: {
      ...(filters.supplierId ? { supplierId: filters.supplierId } : {}),
      ...(filters.purchaseOrderId ? { purchaseOrderId: filters.purchaseOrderId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.q ? { OR: [{ id: { contains: filters.q, mode: "insensitive" } }, { reason: { contains: filters.q, mode: "insensitive" } }] } : {}),
    },
    ...returnOrderWithRelations,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toReturnOrderDTO);
}

export async function getReturnOrder(id: string): Promise<ReturnOrderDTO> {
  const order = await prisma.returnOrder.findUnique({ where: { id }, ...returnOrderWithRelations });
  if (!order) throw new HttpError(404, "Return order not found");
  return toReturnOrderDTO(order);
}

export interface ReturnOrderItemInput {
  assetId: number;
  returnQty: number;
  serialNumber?: string | null;
  unitPriceCents: number;
}

export interface ReturnOrderInput {
  returnDate: string;
  supplierId: number;
  branchId: number;
  purchaseOrderId?: string | null;
  reason: string;
  gstPercentBasisPoints?: number;
  shippingAmountCents?: number;
  notes?: string | null;
  items: ReturnOrderItemInput[];
}

/**
 * §2.7/§4.8: a Return Order requires a Reason and, when linked to a Purchase Order, may only
 * return assets/quantities present on that PO. Stock decreases immediately on creation (the
 * form has no separate draft/submit step in the reference UI — just Cancel / Create).
 */
export async function createReturnOrder(input: ReturnOrderInput): Promise<ReturnOrderDTO> {
  if (!input.reason.trim()) throw new HttpError(400, "Reason is required");
  if (input.items.length === 0) throw new HttpError(400, "At least one return item is required");

  if (input.purchaseOrderId) {
    const po = await prisma.purchaseOrder.findUnique({ where: { id: input.purchaseOrderId }, include: { items: true } });
    if (!po) throw new HttpError(404, "Linked purchase order not found");
    for (const item of input.items) {
      const poItem = po.items.find((p) => p.assetId === item.assetId);
      if (!poItem) throw new HttpError(400, `Asset ${item.assetId} is not on purchase order ${input.purchaseOrderId}`);
      if (item.returnQty > poItem.qty) {
        throw new HttpError(400, `Return qty for asset ${item.assetId} exceeds the quantity on purchase order ${input.purchaseOrderId}`);
      }
    }
  }

  const gstPercentBasisPoints = input.gstPercentBasisPoints ?? 0;
  const shippingAmountCents = input.shippingAmountCents ?? 0;
  const items = input.items.map((i) => ({
    assetId: i.assetId,
    returnQty: i.returnQty,
    serialNumber: i.serialNumber ?? null,
    unitPriceCents: i.unitPriceCents,
    totalCents: i.returnQty * i.unitPriceCents,
  }));
  const subtotalCents = items.reduce((s, i) => s + i.totalCents, 0);
  const pricing = computePricing({
    rentAmountCents: subtotalCents,
    discountType: null,
    discountValue: 0,
    shippingAmountCents,
    labourChargesCents: 0,
    gstEnabled: true,
    gstPercentBasisPoints,
    roundOffEnabled: false,
    roundOffMode: null,
  });

  const id = await nextInventoryOrderId("return");
  await prisma.$transaction(async (tx) => {
    await tx.returnOrder.create({
      data: {
        id,
        returnDate: new Date(input.returnDate),
        supplierId: input.supplierId,
        branchId: input.branchId,
        purchaseOrderId: input.purchaseOrderId ?? null,
        reason: input.reason,
        gstPercentBasisPoints,
        shippingAmountCents,
        notes: input.notes ?? null,
        subtotalCents,
        grandTotalCents: pricing.grandTotalCents,
        status: "submitted",
        items: { create: items },
      },
    });
    await createSystemAdjustment(tx, {
      branchId: input.branchId,
      source: "return_order",
      sourceRefId: id,
      reason: `Return order ${id}: ${input.reason}`,
      items: items.map((i) => ({ assetId: i.assetId, quantity: -i.returnQty })),
    });
  });

  return getReturnOrder(id);
}

export async function updateReturnOrder(id: string, input: { notes?: string | null; status?: "submitted" | "completed" }): Promise<ReturnOrderDTO> {
  const order = await prisma.returnOrder.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "Return order not found");
  await prisma.returnOrder.update({
    where: { id },
    data: { ...(input.notes !== undefined ? { notes: input.notes } : {}), ...(input.status ? { status: input.status } : {}) },
  });
  return getReturnOrder(id);
}
