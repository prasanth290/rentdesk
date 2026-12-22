import type { Tx } from "../lib/prisma.js";
import { prisma } from "../lib/prisma.js";
import { currentTenant, runAsSystem } from "../lib/tenant.js";
import { suggestNumberPrefix, type RecordType } from "@aeoncare/shared";

/**
 * Per-business numbering. Every series has its own counter per business (Counter scope "o<org>:<series>").
 *
 * Order and inventory numbers are database keys, so they must be unique across all businesses: the original
 * business (numberPrefix "") keeps plain numbers (R100093) continuing the old shared counter, and every other
 * business puts its code in front (ZDR-R100001). Return receipts and expenses are only unique within a business,
 * so they have no code (RC100001, EXP1001 in each business).
 */

type Client = Pick<Tx, "counter">;

const PREFIX: Record<RecordType, string> = { rentout: "R", quotation: "Q" };

export type InventoryOrderScope = "adjustment" | "transfer" | "purchase" | "return";

const INVENTORY_PREFIX: Record<InventoryOrderScope, string> = {
  adjustment: "ADJ",
  transfer: "TRF",
  purchase: "PO",
  return: "RET",
};

/** The business's number code, making one from its name the first time it's needed. */
export async function numberPrefix(organizationId = currentTenant().organizationId): Promise<string> {
  return runAsSystem(async () => {
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true, numberPrefix: true } });
    if (org.numberPrefix !== null) return org.numberPrefix;
    const base = suggestNumberPrefix(org.name);
    for (let i = 0; i < 50; i++) {
      const code = i === 0 ? base : `${base.slice(0, 3)}${i + 1}`.slice(0, 4);
      if (await prisma.organization.findUnique({ where: { numberPrefix: code } })) continue;
      try {
        const done = await prisma.organization.updateMany({ where: { id: organizationId, numberPrefix: null }, data: { numberPrefix: code } });
        if (done.count) return code;
        // Someone else set it meanwhile.
        return (await prisma.organization.findUniqueOrThrow({ where: { id: organizationId } })).numberPrefix ?? code;
      } catch {
        // Taken by another business at the same moment: try the next one.
      }
    }
    throw new Error("Could not choose a number code");
  });
}

/**
 * Next value of one of this business's series. `seed` gives the first value when the series is new
 * (it runs once per business and series).
 */
async function nextValue(series: string, seed: () => Promise<number>, client: Client): Promise<number> {
  const scope = `o${currentTenant().organizationId}:${series}`;
  const existing = await client.counter.findUnique({ where: { scope } });
  const first = existing ? 0 : await seed();
  // One atomic statement: creates the series at its first value, or counts up (also if another request created it meanwhile).
  const c = await client.counter.upsert({ where: { scope }, create: { scope, value: first }, update: { value: { increment: 1 } } });
  return c.value;
}

/** For the original business: carry on from the old shared counter, so its numbers continue and never clash. */
async function afterShared(scope: string, start: number, client: Client) {
  const shared = await client.counter.findUnique({ where: { scope } });
  return shared ? shared.value + 1 : start;
}

/** For per-business series: start after the highest number this business already has (e.g. RC100012 → 100013). */
function afterHighest(existing: (string | null)[], start: number) {
  const top = Math.max(start - 1, ...existing.map((v) => Number(/(\d+)$/.exec(v ?? "")?.[1] ?? 0)));
  return top + 1;
}

export async function nextRentoutId(type: RecordType): Promise<string> {
  const prefix = await numberPrefix();
  const n = await nextValue(type, () => (prefix === "" ? afterShared(type, 100001, prisma) : Promise.resolve(100001)), prisma);
  return prefix === "" ? `${PREFIX[type]}${n}` : `${prefix}-${PREFIX[type]}${n}`;
}

/**
 * The four Inventory order series (ADJ/TRF/PO/RET). Callers that already hold a `tx` must pass it through.
 */
export async function nextInventoryOrderId(scope: InventoryOrderScope, client: Client = prisma): Promise<string> {
  const prefix = await numberPrefix();
  const n = await nextValue(scope, () => (prefix === "" ? afterShared(scope, 1001, client) : Promise.resolve(1001)), client);
  return prefix === "" ? `${INVENTORY_PREFIX[scope]}${n}` : `${prefix}-${INVENTORY_PREFIX[scope]}${n}`;
}

/** Expense numbers, per business: EXP1001… */
export async function nextExpenseNumber(client: Client = prisma): Promise<string> {
  const n = await nextValue(
    "expense",
    async () => afterHighest((await prisma.expense.findMany({ select: { number: true } })).map((e) => e.number), 1001),
    client,
  );
  return `EXP${n}`;
}

/** Return receipt numbers, per business: RC100001… (one per batch received together). */
export async function nextReceiptNo(): Promise<string> {
  const n = await nextValue(
    "return_receipt",
    async () =>
      afterHighest((await prisma.rentoutMovement.findMany({ where: { receiptNo: { not: null } }, select: { receiptNo: true } })).map((m) => m.receiptNo), 100001),
    prisma,
  );
  return `RC${n}`;
}
