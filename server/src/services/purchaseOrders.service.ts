import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { nextInventoryOrderId } from "./numbering.service.js";
import { createSystemAdjustment } from "./adjustmentOrders.service.js";
import { computePricing } from "@aeoncare/shared";
import type { PoPaymentStatus, PurchaseOrderDTO, PurchaseOrderStatus } from "@aeoncare/shared";

const purchaseOrderWithRelations = {
  include: {
    supplier: true,
    branch: true,
    responsible: true,
    items: { include: { asset: true } },
    payments: { orderBy: { paymentDate: "desc" as const } },
  },
} satisfies Prisma.PurchaseOrderDefaultArgs;

type PurchaseOrderWithRelations = Prisma.PurchaseOrderGetPayload<typeof purchaseOrderWithRelations>;

function toPurchaseOrderDTO(o: PurchaseOrderWithRelations): PurchaseOrderDTO {
  return {
    id: o.id,
    supplierId: o.supplierId,
    supplierName: o.supplier.name,
    orderDate: o.orderDate.toISOString(),
    expectedDelivery: o.expectedDelivery ? o.expectedDelivery.toISOString() : null,
    branchId: o.branchId,
    branchName: o.branch.name,
    responsibleId: o.responsibleId,
    responsibleName: o.responsible?.name ?? null,
    gstPercentBasisPoints: o.gstPercentBasisPoints,
    shippingAmountCents: o.shippingAmountCents,
    notes: o.notes,
    termsAndConditions: o.termsAndConditions,
    subtotalCents: o.subtotalCents,
    grandTotalCents: o.grandTotalCents,
    paidAmountCents: o.paidAmountCents,
    paymentStatus: o.paymentStatus as PoPaymentStatus,
    status: o.status as PurchaseOrderStatus,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      assetId: i.assetId,
      assetName: i.asset.name,
      qty: i.qty,
      receivedQty: i.receivedQty,
      unitPriceCents: i.unitPriceCents,
      discountCents: i.discountCents,
      totalCents: i.totalCents,
    })),
    payments: o.payments.map((p) => ({
      id: p.id,
      amountCents: p.amountCents,
      paymentDate: p.paymentDate.toISOString(),
      paymentMode: p.paymentMode,
      referenceNumber: p.referenceNumber,
      notes: p.notes,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

function computeTotals(shippingAmountCents: number, gstPercentBasisPoints: number, items: { qty: number; unitPriceCents: number; discountCents: number }[]) {
  const subtotalCents = items.reduce((s, i) => s + i.qty * i.unitPriceCents - i.discountCents, 0);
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
  return { subtotalCents, grandTotalCents: pricing.grandTotalCents };
}

export interface PurchaseOrderListFilters {
  supplierId?: number;
  status?: string;
  paymentStatus?: string;
  q?: string;
}

export async function listPurchaseOrders(filters: PurchaseOrderListFilters): Promise<PurchaseOrderDTO[]> {
  const orders = await prisma.purchaseOrder.findMany({
    where: {
      ...(filters.supplierId ? { supplierId: filters.supplierId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
      ...(filters.q ? { OR: [{ id: { contains: filters.q, mode: "insensitive" } }, { notes: { contains: filters.q, mode: "insensitive" } }] } : {}),
    },
    ...purchaseOrderWithRelations,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toPurchaseOrderDTO);
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrderDTO> {
  const order = await prisma.purchaseOrder.findUnique({ where: { id }, ...purchaseOrderWithRelations });
  if (!order) throw new HttpError(404, "Purchase order not found");
  return toPurchaseOrderDTO(order);
}

export interface PurchaseOrderItemInput {
  assetId: number;
  qty: number;
  unitPriceCents: number;
  discountCents?: number;
}

export interface PurchaseOrderInput {
  supplierId: number;
  orderDate: string;
  expectedDelivery?: string | null;
  branchId: number;
  responsibleId?: number | null;
  gstPercentBasisPoints?: number;
  shippingAmountCents?: number;
  notes?: string | null;
  termsAndConditions?: string | null;
  items: PurchaseOrderItemInput[];
}

export async function createPurchaseOrder(input: PurchaseOrderInput): Promise<PurchaseOrderDTO> {
  if (input.items.length === 0) throw new HttpError(400, "At least one order item is required");
  const gstPercentBasisPoints = input.gstPercentBasisPoints ?? 0;
  const shippingAmountCents = input.shippingAmountCents ?? 0;
  const items = input.items.map((i) => ({
    assetId: i.assetId,
    qty: i.qty,
    unitPriceCents: i.unitPriceCents,
    discountCents: i.discountCents ?? 0,
    totalCents: i.qty * i.unitPriceCents - (i.discountCents ?? 0),
  }));
  const { subtotalCents, grandTotalCents } = computeTotals(shippingAmountCents, gstPercentBasisPoints, items);

  const id = await nextInventoryOrderId("purchase");
  const order = await prisma.purchaseOrder.create({
    data: {
      id,
      supplierId: input.supplierId,
      orderDate: new Date(input.orderDate),
      expectedDelivery: input.expectedDelivery ? new Date(input.expectedDelivery) : null,
      branchId: input.branchId,
      responsibleId: input.responsibleId ?? null,
      gstPercentBasisPoints,
      shippingAmountCents,
      notes: input.notes ?? null,
      termsAndConditions: input.termsAndConditions ?? null,
      subtotalCents,
      grandTotalCents,
      status: "draft",
      paymentStatus: "unpaid",
      items: { create: items },
    },
    ...purchaseOrderWithRelations,
  });
  return toPurchaseOrderDTO(order);
}

export interface PurchaseOrderUpdateInput {
  expectedDelivery?: string | null;
  notes?: string | null;
  status?: "draft" | "ordered" | "cancelled";
  items?: { id: number; receivedQty: number }[];
}

/** §4.8: marking items received (full/partial) auto-generates the corresponding Adjustment Order. */
export async function updatePurchaseOrder(id: string, input: PurchaseOrderUpdateInput): Promise<PurchaseOrderDTO> {
  const order = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
  if (!order) throw new HttpError(404, "Purchase order not found");
  if (order.status === "cancelled") throw new HttpError(400, "Cannot update a cancelled purchase order");

  await prisma.$transaction(async (tx) => {
    if (input.expectedDelivery !== undefined || input.notes !== undefined) {
      await tx.purchaseOrder.update({
        where: { id },
        data: {
          ...(input.expectedDelivery !== undefined
            ? { expectedDelivery: input.expectedDelivery ? new Date(input.expectedDelivery) : null }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
      });
    }

    const receivedDeltas: { assetId: number; delta: number }[] = [];
    for (const itemInput of input.items ?? []) {
      const item = order.items.find((i) => i.id === itemInput.id);
      if (!item) throw new HttpError(404, `Purchase order line item ${itemInput.id} not found`);
      if (itemInput.receivedQty < item.receivedQty) throw new HttpError(400, "receivedQty cannot decrease");
      if (itemInput.receivedQty > item.qty) throw new HttpError(400, "receivedQty cannot exceed ordered qty");
      const delta = itemInput.receivedQty - item.receivedQty;
      if (delta > 0) {
        receivedDeltas.push({ assetId: item.assetId, delta });
        await tx.purchaseOrderItem.update({ where: { id: item.id }, data: { receivedQty: itemInput.receivedQty } });
      }
    }

    if (receivedDeltas.length > 0) {
      await createSystemAdjustment(tx, {
        branchId: order.branchId,
        source: "purchase_order",
        sourceRefId: id,
        reason: `Purchase order ${id} received from supplier`,
        items: receivedDeltas.map((d) => ({ assetId: d.assetId, quantity: d.delta })),
      });
    }

    const freshItems = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: id } });
    const totalQty = freshItems.reduce((s, i) => s + i.qty, 0);
    const totalReceived = freshItems.reduce((s, i) => s + i.receivedQty, 0);

    let nextStatus: PurchaseOrderStatus = order.status as PurchaseOrderStatus;
    if (totalQty > 0 && totalReceived >= totalQty) nextStatus = "received";
    else if (totalReceived > 0) nextStatus = "partially_received";
    else if (input.status) nextStatus = input.status;

    await tx.purchaseOrder.update({ where: { id }, data: { status: nextStatus } });
  });

  return getPurchaseOrder(id);
}

export interface PurchaseOrderPaymentInput {
  amountCents: number;
  paymentDate: string;
  paymentMode: string;
  referenceNumber?: string | null;
  notes?: string | null;
}

export async function recordPurchaseOrderPayment(id: string, input: PurchaseOrderPaymentInput): Promise<PurchaseOrderDTO> {
  const order = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "Purchase order not found");

  await prisma.$transaction(async (tx) => {
    await tx.purchaseOrderPayment.create({
      data: {
        purchaseOrderId: id,
        amountCents: input.amountCents,
        paymentDate: new Date(input.paymentDate),
        paymentMode: input.paymentMode,
        referenceNumber: input.referenceNumber ?? null,
        notes: input.notes ?? null,
      },
    });
    const paidAmountCents = order.paidAmountCents + input.amountCents;
    const paymentStatus: PoPaymentStatus =
      paidAmountCents >= order.grandTotalCents && order.grandTotalCents > 0
        ? "paid"
        : paidAmountCents > 0
          ? "partial"
          : "unpaid";
    await tx.purchaseOrder.update({ where: { id }, data: { paidAmountCents, paymentStatus } });
  });

  return getPurchaseOrder(id);
}
