import { prisma } from "../lib/prisma.js";
import { splitSerials, todayInKolkata, TERMINAL_STATUSES } from "@aeoncare/shared";
import type { InventorySummaryDTO, SerialNumberRowDTO, StockOverviewRowDTO } from "@aeoncare/shared";
import { getOutByAssetForRange } from "./availability.service.js";

export interface StockOverviewFilters {
  branchId?: number;
  categoryId?: number;
  q?: string;
  lowStock?: boolean;
}

/** §2.7 Stock Overview tab — one row per asset+branch with the qty breakdown the table shows. */
export async function getStockOverview(filters: StockOverviewFilters): Promise<StockOverviewRowDTO[]> {
  const today = todayInKolkata();

  const stocks = await prisma.stock.findMany({
    where: {
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      asset: {
        noInventoryTracking: false,
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters.q ? { name: { contains: filters.q, mode: "insensitive" } } : {}),
      },
    },
    include: { asset: { include: { category: true } }, branch: true },
  });

  const outByAsset = await getOutByAssetForRange(filters.branchId, today, today);

  const upcomingLineItems = await prisma.rentoutLineItem.findMany({
    where: {
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      rentFrom: { gt: today },
      rentout: { status: { notIn: TERMINAL_STATUSES } },
    },
    select: { assetId: true, branchId: true, qty: true },
  });
  const upcomingByAssetBranch = new Map<string, number>();
  for (const li of upcomingLineItems) {
    const key = `${li.assetId}:${li.branchId}`;
    upcomingByAssetBranch.set(key, (upcomingByAssetBranch.get(key) ?? 0) + li.qty);
  }

  const rows: StockOverviewRowDTO[] = stocks.map((s) => {
    const outOnRentQty = outByAsset.get(s.assetId) ?? 0;
    const upcomingQty = upcomingByAssetBranch.get(`${s.assetId}:${s.branchId}`) ?? 0;
    const availableQty = Math.max(0, s.quantity - outOnRentQty - upcomingQty - s.underMaintenance);
    const lowStockThreshold = s.asset.lowStockThreshold;
    return {
      assetId: s.assetId,
      assetName: s.asset.name,
      branchId: s.branchId,
      branchName: s.branch.name,
      categoryId: s.asset.categoryId,
      categoryName: s.asset.category?.name ?? null,
      totalQty: s.quantity,
      availableQty,
      outOnRentQty,
      upcomingQty,
      inRepairQty: s.underMaintenance,
      lowStockThreshold,
      isLowStock: availableQty <= lowStockThreshold,
      waitlist: 0,
    };
  });

  return filters.lowStock ? rows.filter((r) => r.isLowStock) : rows;
}

/** §2.7/§3 Stock Overview summary cards. */
export async function getInventorySummary(branchId?: number): Promise<InventorySummaryDTO> {
  const rows = await getStockOverview({ branchId });

  const assets = await prisma.asset.findMany({
    where: { noInventoryTracking: false },
    select: { id: true, purchasePriceCents: true },
  });
  const priceByAsset = new Map(assets.map((a) => [a.id, a.purchasePriceCents ?? 0]));

  const totalStockValueCents = rows.reduce((sum, r) => sum + (priceByAsset.get(r.assetId) ?? 0) * r.totalQty, 0);
  const lowStockItems = rows.filter((r) => r.isLowStock).length;
  const outOfStock = rows.filter((r) => r.availableQty <= 0).length;
  const damagedRepair = rows.reduce((sum, r) => sum + r.inRepairQty, 0);

  const inTransit = await prisma.transferOrder.count({
    where: {
      status: { in: ["in_transit", "partially_delivered"] },
      ...(branchId ? { OR: [{ fromBranchId: branchId }, { toBranchId: branchId }] } : {}),
    },
  });
  const pendingReturns = await prisma.returnOrder.count({
    where: { status: { not: "completed" }, ...(branchId ? { branchId } : {}) },
  });

  return { totalStockValueCents, lowStockItems, outOfStock, damagedRepair, inTransit, pendingReturns };
}

export interface SerialNumberFilters {
  assetId?: number;
  branchId?: number;
  status?: "available" | "out";
}

/**
 * §2.7 Serial Numbers tab / §7 Open Question 2: best-effort view — serials that have ever
 * entered stock via an Adjustment Order, minus serials currently attached to an active
 * (non-terminal) Rentout line item. No dedicated per-unit serial ledger exists yet.
 */
export async function getSerialNumbers(filters: SerialNumberFilters): Promise<SerialNumberRowDTO[]> {
  const items = await prisma.adjustmentOrderItem.findMany({
    where: {
      quantity: { gt: 0 },
      serials: { not: null },
      ...(filters.assetId ? { assetId: filters.assetId } : {}),
      ...(filters.branchId ? { adjustmentOrder: { branchId: filters.branchId } } : {}),
    },
    include: { asset: true, adjustmentOrder: { include: { branch: true } } },
  });

  const outSerials = await prisma.rentoutLineItem.findMany({
    where: { serialNo: { not: null }, rentout: { status: { notIn: TERMINAL_STATUSES } } },
    select: { serialNo: true },
  });
  const outSet = new Set(outSerials.flatMap((s) => splitSerials(s.serialNo)));

  const seen = new Set<string>();
  const rows: SerialNumberRowDTO[] = [];
  for (const item of items) {
    const serials: string[] = item.serials ? JSON.parse(item.serials) : [];
    for (const serial of serials) {
      const key = `${item.assetId}:${item.adjustmentOrder.branchId}:${serial}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const status: "available" | "out" = outSet.has(serial) ? "out" : "available";
      if (filters.status && filters.status !== status) continue;
      rows.push({
        assetId: item.assetId,
        assetName: item.asset.name,
        branchId: item.adjustmentOrder.branchId,
        branchName: item.adjustmentOrder.branch.name,
        serial,
        status,
      });
    }
  }
  return rows;
}
