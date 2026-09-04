import type { PrismaClient } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import type { RecordType } from "@aeoncare/shared";

type Client = Pick<PrismaClient, "counter">;

const PREFIX: Record<RecordType, string> = { rentout: "R", quotation: "Q" };

/** Atomic per-series numbering: separate R.../Q... sequences sharing the same Counter table. */
export async function nextRentoutId(type: RecordType): Promise<string> {
  const counter = await prisma.counter.upsert({
    where: { scope: type },
    create: { scope: type, value: 100001 },
    update: { value: { increment: 1 } },
  });
  return `${PREFIX[type]}${counter.value}`;
}

export type InventoryOrderScope = "adjustment" | "transfer" | "purchase" | "return";

const INVENTORY_PREFIX: Record<InventoryOrderScope, string> = {
  adjustment: "ADJ",
  transfer: "TRF",
  purchase: "PO",
  return: "RET",
};

/**
 * Same atomic-counter pattern as nextRentoutId, for the four Inventory order series
 * (ADJ.../TRF.../PO.../RET...). Accepts an optional transaction client — callers that already
 * hold a `tx` (e.g. createSystemAdjustment) must pass it through: SQLite allows only one writer
 * at a time, so upserting via the global `prisma` client from inside an open `tx` deadlocks
 * until the transaction times out.
 */
export async function nextInventoryOrderId(scope: InventoryOrderScope, client: Client = prisma): Promise<string> {
  const counter = await client.counter.upsert({
    where: { scope },
    create: { scope, value: 1001 },
    update: { value: { increment: 1 } },
  });
  return `${INVENTORY_PREFIX[scope]}${counter.value}`;
}

/** Same atomic-counter pattern, for Expense numbers (EXP1001...). */
export async function nextExpenseNumber(client: Client = prisma): Promise<string> {
  const counter = await client.counter.upsert({
    where: { scope: "expense" },
    create: { scope: "expense", value: 1001 },
    update: { value: { increment: 1 } },
  });
  return `EXP${counter.value}`;
}
