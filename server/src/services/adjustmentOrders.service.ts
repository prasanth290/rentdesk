import type { Prisma } from "@prisma/client";
import type { Tx as TenantTx } from "../lib/prisma.js";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { nextInventoryOrderId } from "./numbering.service.js";
import type { AdjustmentOrderDTO, AdjustmentSource } from "@aeoncare/shared";

type Tx = TenantTx;

const adjustmentWithRelations = {
  include: { branch: true, createdBy: true, items: { include: { asset: true } } },
} satisfies Prisma.AdjustmentOrderDefaultArgs;

type AdjustmentWithRelations = Prisma.AdjustmentOrderGetPayload<typeof adjustmentWithRelations>;

function toAdjustmentDTO(o: AdjustmentWithRelations): AdjustmentOrderDTO {
  return {
    id: o.id,
    adjustmentDate: o.adjustmentDate.toISOString(),
    branchId: o.branchId,
    branchName: o.branch.name,
    source: o.source as AdjustmentSource,
    sourceRefId: o.sourceRefId,
    reason: o.reason,
    notes: o.notes,
    createdById: o.createdById,
    createdByName: o.createdBy?.name ?? null,
    status: o.status as AdjustmentOrderDTO["status"],
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      assetId: i.assetId,
      assetName: i.asset.name,
      quantity: i.quantity,
      serials: i.serials ? (JSON.parse(i.serials) as string[]) : [],
    })),
  };
}

/**
 * §4.6/§4.8 — applies one AdjustmentOrderItem's signed quantity to Stock.quantity, inside
 * the caller's transaction. Throws if the resulting stock would go negative.
 */
export async function applyStockDelta(tx: Tx, assetId: number, branchId: number, quantity: number): Promise<void> {
  const existing = await tx.stock.findUnique({ where: { assetId_branchId: { assetId, branchId } } });
  const nextQty = (existing?.quantity ?? 0) + quantity;
  if (nextQty < 0) {
    throw new HttpError(400, `Adjustment would take stock negative for asset ${assetId} at branch ${branchId}`);
  }
  await tx.stock.upsert({
    where: { assetId_branchId: { assetId, branchId } },
    create: { assetId, branchId, quantity: nextQty },
    update: { quantity: nextQty },
  });
}

export interface AdjustmentItemInput {
  assetId: number;
  quantity: number;
  serials?: string[];
}

export interface CreateSystemAdjustmentInput {
  branchId: number;
  adjustmentDate?: Date;
  source: Exclude<AdjustmentSource, "manual_correction">;
  sourceRefId: string;
  reason: string;
  createdById?: number | null;
  items: AdjustmentItemInput[];
}

/**
 * §4.8 — used internally by Purchase/Transfer/Return order flows to auto-generate an
 * approved Adjustment Order and apply its stock deltas, atomically, inside the caller's
 * own transaction (tx). Not exposed as a standalone endpoint — see createAdjustmentOrder
 * for the user-facing manual-correction path.
 */
export async function createSystemAdjustment(tx: Tx, input: CreateSystemAdjustmentInput): Promise<string> {
  const id = await nextInventoryOrderId("adjustment", tx);
  await tx.adjustmentOrder.create({
    data: {
      id,
      adjustmentDate: input.adjustmentDate ?? new Date(),
      branchId: input.branchId,
      source: input.source,
      sourceRefId: input.sourceRefId,
      reason: input.reason,
      createdById: input.createdById ?? null,
      status: "approved",
      items: {
        create: input.items.map((i) => ({
          assetId: i.assetId,
          quantity: i.quantity,
          serials: i.serials?.length ? JSON.stringify(i.serials) : null,
        })),
      },
    },
  });
  for (const item of input.items) {
    await applyStockDelta(tx, item.assetId, input.branchId, item.quantity);
  }
  return id;
}

export interface AdjustmentOrderListFilters {
  branchId?: number;
  source?: string;
  status?: string;
  q?: string;
}

export async function listAdjustmentOrders(filters: AdjustmentOrderListFilters): Promise<AdjustmentOrderDTO[]> {
  const orders = await prisma.adjustmentOrder.findMany({
    where: {
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      ...(filters.source ? { source: filters.source } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.q
        ? { OR: [{ id: { contains: filters.q, mode: "insensitive" } }, { reason: { contains: filters.q, mode: "insensitive" } }, { notes: { contains: filters.q, mode: "insensitive" } }] }
        : {}),
    },
    ...adjustmentWithRelations,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toAdjustmentDTO);
}

export async function getAdjustmentOrder(id: string): Promise<AdjustmentOrderDTO> {
  const order = await prisma.adjustmentOrder.findUnique({ where: { id }, ...adjustmentWithRelations });
  if (!order) throw new HttpError(404, "Adjustment order not found");
  return toAdjustmentDTO(order);
}

export interface AdjustmentOrderInput {
  adjustmentDate: string;
  branchId: number;
  reason?: string | null;
  notes?: string | null;
  createdById?: number | null;
  status?: "draft" | "approved";
  items: AdjustmentItemInput[];
}

/** The user-facing manual-correction create path (§2.7 Adjustment Orders create form). */
export async function createAdjustmentOrder(input: AdjustmentOrderInput): Promise<AdjustmentOrderDTO> {
  if (input.items.length === 0) throw new HttpError(400, "At least one adjustment item is required");
  const id = await nextInventoryOrderId("adjustment");
  const status = input.status ?? "approved";

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.adjustmentOrder.create({
      data: {
        id,
        adjustmentDate: new Date(input.adjustmentDate),
        branchId: input.branchId,
        source: "manual_correction",
        reason: input.reason ?? null,
        notes: input.notes ?? null,
        createdById: input.createdById ?? null,
        status,
        items: {
          create: input.items.map((i) => ({
            assetId: i.assetId,
            quantity: i.quantity,
            serials: i.serials?.length ? JSON.stringify(i.serials) : null,
          })),
        },
      },
      ...adjustmentWithRelations,
    });
    if (status === "approved") {
      for (const item of input.items) {
        await applyStockDelta(tx, item.assetId, input.branchId, item.quantity);
      }
    }
    return created;
  });

  return toAdjustmentDTO(order);
}

/** Approves a draft Adjustment Order, applying its stock deltas. Idempotent no-op if already approved. */
export async function approveAdjustmentOrder(id: string): Promise<AdjustmentOrderDTO> {
  const order = await prisma.adjustmentOrder.findUnique({ where: { id }, include: { items: true } });
  if (!order) throw new HttpError(404, "Adjustment order not found");
  if (order.status === "approved") return getAdjustmentOrder(id);

  await prisma.$transaction(async (tx) => {
    await tx.adjustmentOrder.update({ where: { id }, data: { status: "approved" } });
    for (const item of order.items) {
      await applyStockDelta(tx, item.assetId, order.branchId, item.quantity);
    }
  });
  return getAdjustmentOrder(id);
}

export async function updateAdjustmentOrder(
  id: string,
  input: { reason?: string | null; notes?: string | null; status?: "draft" | "approved" },
): Promise<AdjustmentOrderDTO> {
  const order = await prisma.adjustmentOrder.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "Adjustment order not found");

  if (input.status === "approved" && order.status === "draft") {
    return approveAdjustmentOrder(id);
  }
  await prisma.adjustmentOrder.update({
    where: { id },
    data: { reason: input.reason, notes: input.notes },
  });
  return getAdjustmentOrder(id);
}

export async function deleteAdjustmentOrder(id: string): Promise<void> {
  const order = await prisma.adjustmentOrder.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "Adjustment order not found");
  if (order.status === "approved") {
    throw new HttpError(400, "An approved Adjustment Order is part of the stock ledger and cannot be deleted");
  }
  await prisma.adjustmentOrder.delete({ where: { id } });
}
