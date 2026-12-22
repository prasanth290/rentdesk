import { prisma } from "../lib/prisma.js";
import { rangesOverlap, TERMINAL_STATUSES, todayInKolkata } from "@aeoncare/shared";

/**
 * Orders that hold stock: open rentouts (drafts included, so two people building orders can't both
 * take the last unit). Quotations are only offers and never hold stock; a converted quotation's
 * rentout holds it instead.
 */
export const HOLDS_STOCK = { type: "rentout", status: { notIn: TERMINAL_STATUSES } };

/**
 * §4.3 — the single date-range overlap availability check, shared by the asset picker,
 * Fleet Health, and (via getOutByAssetForRange) the Calendar Timeline. An asset is
 * selectable only if getAvailableQty(...) > 0 for the requested branch/date-range.
 */
export async function getAvailableQty(
  assetId: number,
  branchId: number,
  rentFrom: Date,
  rentTo: Date,
  excludeLineItemId?: number,
): Promise<number> {
  const stock = await prisma.stock.findUnique({
    where: { assetId_branchId: { assetId, branchId } },
  });
  const totalQty = stock ? stock.quantity - stock.underMaintenance : 0;
  if (totalQty <= 0) return 0;

  const candidates = await prisma.rentoutLineItem.findMany({
    where: {
      assetId,
      branchId,
      ...(excludeLineItemId ? { id: { not: excludeLineItemId } } : {}),
      rentout: HOLDS_STOCK,
    },
    select: { qty: true, rentFrom: true, rentTo: true },
  });

  const bookedQty = candidates
    .filter((c) => rangesOverlap(rentFrom, rentTo, c.rentFrom, c.rentTo))
    .reduce((sum, c) => sum + c.qty, 0);

  return Math.max(0, totalQty - bookedQty);
}

/**
 * Booked quantity per asset for a date range (defaults to "today" for Fleet Health's
 * "currently out" semantics), optionally scoped to a branch. Replaces the old
 * assets.service.ts#findActiveRentoutAssetIds, which only ever checked `today` and
 * couldn't answer "available between date A and date B".
 */
export async function getOutByAssetForRange(
  branchId?: number,
  rentFrom?: Date,
  rentTo?: Date,
): Promise<Map<number, number>> {
  const from = rentFrom ?? todayInKolkata();
  const to = rentTo ?? from;

  const lineItems = await prisma.rentoutLineItem.findMany({
    where: {
      ...(branchId ? { branchId } : {}),
      rentout: HOLDS_STOCK,
    },
    select: { assetId: true, qty: true, rentFrom: true, rentTo: true },
  });

  const outByAsset = new Map<number, number>();
  for (const item of lineItems) {
    if (!rangesOverlap(from, to, item.rentFrom, item.rentTo)) continue;
    outByAsset.set(item.assetId, (outByAsset.get(item.assetId) ?? 0) + item.qty);
  }
  return outByAsset;
}
