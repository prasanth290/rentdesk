import { prisma } from "../lib/prisma.js";
import type { FleetHealthDTO } from "@aeoncare/shared";
import { getOutByAssetForRange } from "./availability.service.js";

export async function getFleetHealth(branchId?: number): Promise<FleetHealthDTO> {
  const stocks = await prisma.stock.findMany({
    where: {
      ...(branchId ? { branchId } : {}),
      asset: { noInventoryTracking: false },
    },
  });

  const totalQuantity = stocks.reduce((sum, s) => sum + s.quantity, 0);
  const underMaintenance = stocks.reduce((sum, s) => sum + s.underMaintenance, 0);

  const outByAsset = await getOutByAssetForRange(branchId);
  const rentedOut = Array.from(outByAsset.values()).reduce((sum, n) => sum + n, 0);

  const available = Math.max(0, totalQuantity - underMaintenance - rentedOut);

  return { available, rentedOut: Math.min(rentedOut, totalQuantity), underMaintenance };
}
