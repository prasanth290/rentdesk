import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { nextInventoryOrderId } from "./numbering.service.js";
import { createSystemAdjustment } from "./adjustmentOrders.service.js";
import type { TransferOrderDTO, TransferStatus } from "@aeoncare/shared";

const transferWithRelations = {
  include: {
    fromBranch: true,
    fromBranchResponsible: true,
    toBranch: true,
    toBranchResponsible: true,
    items: { include: { asset: true } },
  },
} satisfies Prisma.TransferOrderDefaultArgs;

type TransferWithRelations = Prisma.TransferOrderGetPayload<typeof transferWithRelations>;

function toTransferDTO(o: TransferWithRelations): TransferOrderDTO {
  return {
    id: o.id,
    orderDate: o.orderDate.toISOString(),
    deliveryDate: o.deliveryDate ? o.deliveryDate.toISOString() : null,
    receiveDate: o.receiveDate ? o.receiveDate.toISOString() : null,
    fromBranchId: o.fromBranchId,
    fromBranchName: o.fromBranch.name,
    fromBranchResponsibleId: o.fromBranchResponsibleId,
    fromBranchResponsibleName: o.fromBranchResponsible?.name ?? null,
    toBranchId: o.toBranchId,
    toBranchName: o.toBranch.name,
    toBranchResponsibleId: o.toBranchResponsibleId,
    toBranchResponsibleName: o.toBranchResponsible?.name ?? null,
    notes: o.notes,
    status: o.status as TransferStatus,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      assetId: i.assetId,
      assetName: i.asset.name,
      transferQty: i.transferQty,
      deliveredQty: i.deliveredQty,
      receivedQty: i.receivedQty,
    })),
  };
}

/**
 * §4.8: derives TransferOrder.status purely from qty completion across items — there is no
 * separate "ship" action in this build, so "in_transit" means partial delivery has started.
 */
function deriveStatus(items: { transferQty: number; deliveredQty: number; receivedQty: number }[]): TransferStatus {
  const totalTransfer = items.reduce((s, i) => s + i.transferQty, 0);
  const totalDelivered = items.reduce((s, i) => s + i.deliveredQty, 0);
  const totalReceived = items.reduce((s, i) => s + i.receivedQty, 0);
  if (totalTransfer > 0 && totalReceived >= totalTransfer) return "received";
  if (totalReceived > 0) return "partially_delivered";
  if (totalTransfer > 0 && totalDelivered >= totalTransfer) return "delivered";
  if (totalDelivered > 0) return "in_transit";
  return "draft";
}

export interface TransferOrderListFilters {
  fromBranchId?: number;
  toBranchId?: number;
  status?: string;
  q?: string;
}

export async function listTransferOrders(filters: TransferOrderListFilters): Promise<TransferOrderDTO[]> {
  const orders = await prisma.transferOrder.findMany({
    where: {
      ...(filters.fromBranchId ? { fromBranchId: filters.fromBranchId } : {}),
      ...(filters.toBranchId ? { toBranchId: filters.toBranchId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.q ? { OR: [{ id: { contains: filters.q, mode: "insensitive" } }, { notes: { contains: filters.q, mode: "insensitive" } }] } : {}),
    },
    ...transferWithRelations,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toTransferDTO);
}

export async function getTransferOrder(id: string): Promise<TransferOrderDTO> {
  const order = await prisma.transferOrder.findUnique({ where: { id }, ...transferWithRelations });
  if (!order) throw new HttpError(404, "Transfer order not found");
  return toTransferDTO(order);
}

export interface TransferOrderInput {
  orderDate: string;
  deliveryDate?: string | null;
  receiveDate?: string | null;
  fromBranchId: number;
  fromBranchResponsibleId?: number | null;
  toBranchId: number;
  toBranchResponsibleId?: number | null;
  notes?: string | null;
  items: { assetId: number; transferQty: number }[];
}

export async function createTransferOrder(input: TransferOrderInput): Promise<TransferOrderDTO> {
  if (input.fromBranchId === input.toBranchId) throw new HttpError(400, "From and To branch must differ");
  if (input.items.length === 0) throw new HttpError(400, "At least one transfer item is required");

  const id = await nextInventoryOrderId("transfer");
  const order = await prisma.transferOrder.create({
    data: {
      id,
      orderDate: new Date(input.orderDate),
      deliveryDate: input.deliveryDate ? new Date(input.deliveryDate) : null,
      receiveDate: input.receiveDate ? new Date(input.receiveDate) : null,
      fromBranchId: input.fromBranchId,
      fromBranchResponsibleId: input.fromBranchResponsibleId ?? null,
      toBranchId: input.toBranchId,
      toBranchResponsibleId: input.toBranchResponsibleId ?? null,
      notes: input.notes ?? null,
      status: "draft",
      items: { create: input.items.map((i) => ({ assetId: i.assetId, transferQty: i.transferQty })) },
    },
    ...transferWithRelations,
  });
  return toTransferDTO(order);
}

export interface TransferOrderUpdateInput {
  deliveryDate?: string | null;
  receiveDate?: string | null;
  notes?: string | null;
  items?: { id: number; deliveredQty?: number; receivedQty?: number }[];
}

/**
 * §4.8: updating delivered_qty/received_qty per line triggers ledger entries — a negative
 * Adjustment at the From branch for newly-delivered qty, a positive one at the To branch for
 * newly-received qty — then re-derives the order's overall status.
 */
export async function updateTransferOrder(id: string, input: TransferOrderUpdateInput): Promise<TransferOrderDTO> {
  const order = await prisma.transferOrder.findUnique({ where: { id }, include: { items: true } });
  if (!order) throw new HttpError(404, "Transfer order not found");

  await prisma.$transaction(async (tx) => {
    if (input.deliveryDate !== undefined || input.receiveDate !== undefined || input.notes !== undefined) {
      await tx.transferOrder.update({
        where: { id },
        data: {
          ...(input.deliveryDate !== undefined ? { deliveryDate: input.deliveryDate ? new Date(input.deliveryDate) : null } : {}),
          ...(input.receiveDate !== undefined ? { receiveDate: input.receiveDate ? new Date(input.receiveDate) : null } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
      });
    }

    const deliveredDeltas: { assetId: number; delta: number }[] = [];
    const receivedDeltas: { assetId: number; delta: number }[] = [];

    for (const itemInput of input.items ?? []) {
      const item = order.items.find((i) => i.id === itemInput.id);
      if (!item) throw new HttpError(404, `Transfer line item ${itemInput.id} not found`);

      const data: { deliveredQty?: number; receivedQty?: number } = {};
      if (itemInput.deliveredQty !== undefined) {
        if (itemInput.deliveredQty < item.deliveredQty) throw new HttpError(400, "deliveredQty cannot decrease");
        if (itemInput.deliveredQty > item.transferQty) throw new HttpError(400, "deliveredQty cannot exceed transferQty");
        const delta = itemInput.deliveredQty - item.deliveredQty;
        if (delta > 0) deliveredDeltas.push({ assetId: item.assetId, delta });
        data.deliveredQty = itemInput.deliveredQty;
      }
      if (itemInput.receivedQty !== undefined) {
        const deliveredCap = data.deliveredQty ?? item.deliveredQty;
        if (itemInput.receivedQty < item.receivedQty) throw new HttpError(400, "receivedQty cannot decrease");
        if (itemInput.receivedQty > deliveredCap) throw new HttpError(400, "receivedQty cannot exceed deliveredQty");
        const delta = itemInput.receivedQty - item.receivedQty;
        if (delta > 0) receivedDeltas.push({ assetId: item.assetId, delta });
        data.receivedQty = itemInput.receivedQty;
      }
      if (Object.keys(data).length > 0) {
        await tx.transferOrderItem.update({ where: { id: item.id }, data });
      }
    }

    if (deliveredDeltas.length > 0) {
      await createSystemAdjustment(tx, {
        branchId: order.fromBranchId,
        source: "transfer_order",
        sourceRefId: id,
        reason: `Transfer ${id} delivered to ${order.toBranchId}`,
        items: deliveredDeltas.map((d) => ({ assetId: d.assetId, quantity: -d.delta })),
      });
    }
    if (receivedDeltas.length > 0) {
      await createSystemAdjustment(tx, {
        branchId: order.toBranchId,
        source: "transfer_order",
        sourceRefId: id,
        reason: `Transfer ${id} received from ${order.fromBranchId}`,
        items: receivedDeltas.map((d) => ({ assetId: d.assetId, quantity: d.delta })),
      });
    }

    const freshItems = await tx.transferOrderItem.findMany({ where: { transferOrderId: id } });
    await tx.transferOrder.update({ where: { id }, data: { status: deriveStatus(freshItems) } });
  });

  return getTransferOrder(id);
}
