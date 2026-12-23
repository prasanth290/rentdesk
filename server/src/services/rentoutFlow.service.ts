import { nextReceiptNo } from "./numbering.service.js";
import { getAvailableQty } from "./availability.service.js";
import { prisma, type Tx } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { currentTenant } from "../lib/tenant.js";
import { notifyAssetsDelivered, notifyAssetsReceived } from "./notifications.service.js";
import { getSerialNumbers } from "./inventory.service.js";
import {
  TERMINAL_STATUSES,
  rangesOverlap,
  splitSerials,
  todayISO,
  todayInKolkata,
  formatDDMMYYYY,
  dueBackAt,
  type BookingStatus,
  type MovementKind,
  type RentoutMovementDTO,
  type ReturnCondition,
  type SerialOptionDTO,
} from "@aeoncare/shared";
import type { Prisma } from "@prisma/client";

/** Orders whose hand-over can no longer change. */
const CLOSED: BookingStatus[] = ["Cancelled", "Pending Cancel", "Draft"];

type MovementRow = Prisma.RentoutMovementGetPayload<{ include: { lineItem: { include: { asset: true } } } }>;

function toDTO(m: MovementRow): RentoutMovementDTO {
  return {
    id: m.id,
    lineItemId: m.lineItemId,
    assetName: m.lineItem.asset.name,
    kind: m.kind as MovementKind,
    qty: m.qty,
    serials: splitSerials(m.serials),
    condition: (m.condition as ReturnCondition | null) ?? null,
    note: m.note,
    receiptNo: m.receiptNo,
    photoUrls: JSON.parse(m.photoUrls) as string[],
    at: m.at.toISOString(),
    byName: m.byName,
  };
}

/** Units delivered and returned so far, per line. */
export async function lineProgress(rentoutId: string): Promise<Map<number, { delivered: number; returned: number }>> {
  const rows = await prisma.rentoutMovement.groupBy({ by: ["lineItemId", "kind"], where: { rentoutId }, _sum: { qty: true } });
  const out = new Map<number, { delivered: number; returned: number }>();
  for (const r of rows) {
    const p = out.get(r.lineItemId) ?? { delivered: 0, returned: 0 };
    if (r.kind === "deliver") p.delivered += r._sum.qty ?? 0;
    else p.returned += r._sum.qty ?? 0;
    out.set(r.lineItemId, p);
  }
  return out;
}

export async function listMovements(rentoutId: string): Promise<RentoutMovementDTO[]> {
  await loadOrder(rentoutId);
  const rows = await prisma.rentoutMovement.findMany({
    where: { rentoutId },
    include: { lineItem: { include: { asset: true } } },
    orderBy: [{ at: "desc" }, { id: "desc" }],
  });
  return rows.map(toDTO);
}

async function loadOrder(rentoutId: string) {
  const r = await prisma.rentout.findUnique({ where: { id: rentoutId }, include: { lineItems: { include: { asset: true } }, customer: true } });
  if (!r) throw new HttpError(404, "Rentout not found");
  return r;
}

/** A picked day; today (or nothing) means "now", so same-day entries keep their time. Future days are refused. */
function whenFrom(day: string | null | undefined): Date {
  if (!day || day.slice(0, 10) === todayISO()) return new Date();
  if (day.slice(0, 10) > todayISO()) throw new HttpError(400, "The date can't be in the future");
  return new Date(`${day.slice(0, 10)}T12:00:00.000Z`);
}

async function myName(): Promise<string | null> {
  const id = currentTenant().userId;
  if (!id) return null;
  return (await prisma.user.findUnique({ where: { id }, select: { name: true } }))?.name ?? null;
}

/** Move the order's status to match what is out with the customer. Called after every hand-over change. */
export async function syncStatus(rentoutId: string): Promise<void> {
  const r = await loadOrder(rentoutId);
  if (r.type !== "rentout" || CLOSED.includes(r.status as BookingStatus)) return;
  const progress = await lineProgress(rentoutId);
  let total = 0;
  let delivered = 0;
  let returned = 0;
  for (const li of r.lineItems) {
    const p = progress.get(li.id) ?? { delivered: 0, returned: 0 };
    total += li.qty;
    delivered += Math.min(p.delivered, li.qty);
    returned += Math.min(p.returned, li.qty);
  }
  let next: BookingStatus;
  if (total > 0 && returned >= total) next = "Completed";
  else if (delivered === 0) next = r.status === "Postponed" ? "Postponed" : "Upcoming";
  else if (delivered < total) next = "Partially delivered";
  else if (["Delivered", "Ongoing", "Overdue"].includes(r.status)) next = r.status as BookingStatus;
  else next = dueBackAt(r.rentTo, r.rentToTime) <= new Date() ? "Overdue" : "Delivered";
  if (next === r.status) return;

  await prisma.rentout.update({ where: { id: rentoutId }, data: { status: next } });
  const info = { rentoutId, customerId: r.customerId, customerName: r.customer.name };
  if (next === "Completed") await notifyAssetsReceived(info);
  else if (next !== "Upcoming" && next !== "Postponed" && ["Upcoming", "Postponed"].includes(r.status)) await notifyAssetsDelivered(info);
}

export interface DeliverInput {
  items: { lineItemId: number; qty: number; serials?: string[] }[];
  at?: string | null;
  note?: string | null;
  driverId?: number | null;
  photoUrls?: string[];
}

export async function deliver(rentoutId: string, input: DeliverInput): Promise<RentoutMovementDTO[]> {
  const r = await loadOrder(rentoutId);
  if (r.type !== "rentout") throw new HttpError(400, "Quotations aren't delivered");
  if (CLOSED.includes(r.status as BookingStatus) || r.status === "Completed") throw new HttpError(409, `This order is "${r.status}", so nothing can be delivered`);
  const progress = await lineProgress(rentoutId);
  const items = input.items.filter((i) => i.qty > 0);
  if (!items.length) throw new HttpError(400, "Choose at least one unit to deliver");

  const data: Prisma.RentoutMovementUncheckedCreateInput[] = [];
  const byName = await myName();
  const at = whenFrom(input.at);
  for (const it of items) {
    const li = r.lineItems.find((l) => l.id === it.lineItemId);
    if (!li) throw new HttpError(404, "That item isn't on this order");
    const left = li.qty - (progress.get(li.id)?.delivered ?? 0);
    if (it.qty > left) throw new HttpError(409, `${li.asset.name}: only ${left} unit(s) left to deliver`);
    const serials = (it.serials ?? []).map((s) => s.trim()).filter(Boolean);
    if (li.asset.enableSerialNumber && serials.length !== it.qty) {
      throw new HttpError(400, `${li.asset.name}: pick ${it.qty} serial number(s) for the units being delivered`);
    }
    data.push({
      rentoutId,
      lineItemId: li.id,
      kind: "deliver",
      qty: it.qty,
      serials: serials.length ? serials.join(", ") : null,
      note: input.note?.trim() || null,
      photoUrls: JSON.stringify(input.photoUrls ?? []),
      at,
      byName,
    });
  }
  // Handing over before the rent starts: the rent now starts on the handover day, so the calendar and
  // availability show the items as out. Only if they're free for the extra days. The price isn't changed.
  const handoverDay = new Date(`${(input.at?.slice(0, 10) || todayISO())}T00:00:00.000Z`);
  const early = r.lineItems.filter((li) => items.some((it) => it.lineItemId === li.id) && li.rentFrom > handoverDay);
  for (const li of early) {
    if (li.asset.noInventoryTracking) continue;
    const free = await getAvailableQty(li.assetId, li.branchId, handoverDay, li.rentTo, li.id);
    if (free < li.qty) {
      throw new HttpError(
        409,
        `${li.asset.name} is booked on another order before ${formatDDMMYYYY(li.rentFrom)}, so it can't be handed over early on ${formatDDMMYYYY(handoverDay)}.`,
      );
    }
  }
  const moveOrderStart = r.rentFrom > handoverDay;

  await prisma.$transaction(async (tx) => {
    for (const d of data) await tx.rentoutMovement.create({ data: d });
    if (input.driverId !== undefined) await tx.rentout.update({ where: { id: rentoutId }, data: { driverId: input.driverId } });
    for (const li of early) await tx.rentoutLineItem.update({ where: { id: li.id }, data: { rentFrom: handoverDay } });
    if (moveOrderStart) {
      await tx.rentout.update({ where: { id: rentoutId }, data: { rentFrom: handoverDay, rentFromTime: null } });
      await tx.auditLog.create({
        data: {
          action: "early_handover",
          rentoutId,
          beforeJson: JSON.stringify({ rentFrom: r.rentFrom, rentFromTime: r.rentFromTime }),
          afterJson: JSON.stringify({ rentFrom: handoverDay, lines: early.map((l) => l.id) }),
        },
      });
    }
  });
  await syncStatus(rentoutId);
  return listMovements(rentoutId);
}

export interface ReceiveInput {
  items: { lineItemId: number; qty: number; condition: ReturnCondition; note?: string | null }[];
  at?: string | null;
  note?: string | null;
  photoUrls?: string[];
}

/** Damaged units go to maintenance at the branch they were rented from, so they aren't offered again until fixed. */
async function shiftMaintenance(tx: Pick<Tx, "stock">, assetId: number, branchId: number, by: number) {
  const stock = await tx.stock.findUnique({ where: { assetId_branchId: { assetId, branchId } } });
  if (!stock) return;
  const next = Math.min(stock.quantity, Math.max(0, stock.underMaintenance + by));
  await tx.stock.update({ where: { id: stock.id }, data: { underMaintenance: next } });
}

export async function receive(rentoutId: string, input: ReceiveInput): Promise<RentoutMovementDTO[]> {
  const r = await loadOrder(rentoutId);
  if (r.type !== "rentout") throw new HttpError(400, "Quotations aren't received");
  if (CLOSED.includes(r.status as BookingStatus)) throw new HttpError(409, `This order is "${r.status}", so nothing can be received`);
  const progress = await lineProgress(rentoutId);
  const items = input.items.filter((i) => i.qty > 0);
  if (!items.length) throw new HttpError(400, "Choose at least one unit to receive");

  // The same line can appear twice (e.g. 2 good + 1 damaged), so count what this batch already takes.
  const taking = new Map<number, number>();
  for (const it of items) {
    const li = r.lineItems.find((l) => l.id === it.lineItemId);
    if (!li) throw new HttpError(404, "That item isn't on this order");
    const p = progress.get(li.id) ?? { delivered: 0, returned: 0 };
    const out = p.delivered - p.returned - (taking.get(li.id) ?? 0);
    if (it.qty > out) throw new HttpError(409, `${li.asset.name}: only ${Math.max(0, out)} unit(s) are with the customer`);
    taking.set(li.id, (taking.get(li.id) ?? 0) + it.qty);
  }

  const at = whenFrom(input.at);
  const receiptNo = await nextReceiptNo();
  const byName = await myName();
  await prisma.$transaction(async (tx) => {
    for (const it of items) {
      const li = r.lineItems.find((l) => l.id === it.lineItemId)!;
      await tx.rentoutMovement.create({
        data: {
          rentoutId,
          lineItemId: li.id,
          kind: "return",
          qty: it.qty,
          condition: it.condition,
          note: it.note?.trim() || input.note?.trim() || null,
          receiptNo,
          photoUrls: JSON.stringify(input.photoUrls ?? []),
          at,
          byName,
        },
      });
      if (it.condition === "damaged" && !li.asset.noInventoryTracking) await shiftMaintenance(tx, li.assetId, li.branchId, it.qty);
    }
  });
  await syncStatus(rentoutId);
  return listMovements(rentoutId);
}

/** Take back a delivery or return entered by mistake. A delivery can't be undone while its units are still counted as returned. */
export async function undoMovement(rentoutId: string, movementId: number): Promise<RentoutMovementDTO[]> {
  const r = await loadOrder(rentoutId);
  if (CLOSED.includes(r.status as BookingStatus)) throw new HttpError(409, `This order is "${r.status}", so it can't be changed`);
  const m = await prisma.rentoutMovement.findFirst({ where: { id: movementId, rentoutId }, include: { lineItem: { include: { asset: true } } } });
  if (!m) throw new HttpError(404, "Entry not found");
  if (m.kind === "deliver") {
    const p = (await lineProgress(rentoutId)).get(m.lineItemId) ?? { delivered: 0, returned: 0 };
    if (p.delivered - m.qty < p.returned) throw new HttpError(409, "Undo the return of these units first");
  }
  await prisma.$transaction(async (tx) => {
    await tx.rentoutMovement.delete({ where: { id: m.id } });
    if (m.kind === "return" && m.condition === "damaged" && !m.lineItem.asset.noInventoryTracking) {
      await shiftMaintenance(tx, m.lineItem.assetId, m.lineItem.branchId, -m.qty);
    }
  });
  await syncStatus(rentoutId);
  return listMovements(rentoutId);
}

/** Driver app: a finished door delivery / pickup covers every unit still pending. */
export async function settleFromHandover(rentoutId: string, kind: "delivery" | "pickup", result: string, photoUrls: string[]): Promise<void> {
  if (result === "Partially delivered") return;
  const r = await loadOrder(rentoutId);
  const progress = await lineProgress(rentoutId);
  const byName = await myName();
  const rows: Prisma.RentoutMovementUncheckedCreateInput[] = [];
  for (const li of r.lineItems) {
    const p = progress.get(li.id) ?? { delivered: 0, returned: 0 };
    const toDeliver = li.qty - p.delivered;
    if (toDeliver > 0) {
      rows.push({ rentoutId, lineItemId: li.id, kind: "deliver", qty: toDeliver, serials: li.serialNo, note: "Driver app", photoUrls: JSON.stringify(kind === "delivery" ? photoUrls : []), byName });
    }
    const toReturn = li.qty - p.returned;
    if (kind === "pickup" && toReturn > 0) {
      rows.push({ rentoutId, lineItemId: li.id, kind: "return", qty: toReturn, condition: "good", note: "Driver app", photoUrls: JSON.stringify(photoUrls), byName });
    }
  }
  if (!rows.length) return;
  const receiptNo = rows.some((x) => x.kind === "return") ? await nextReceiptNo() : null;
  await prisma.rentoutMovement.createMany({ data: rows.map((x) => (x.kind === "return" ? { ...x, receiptNo } : x)) });
}

/** Serial numbers on record for the line's asset at its branch, and which other orders hold them. */
export async function serialOptions(rentoutId: string, lineItemId: number): Promise<SerialOptionDTO[]> {
  const r = await loadOrder(rentoutId);
  const li = r.lineItems.find((l) => l.id === lineItemId);
  if (!li) throw new HttpError(404, "That item isn't on this order");
  const known = await getSerialNumbers({ assetId: li.assetId, branchId: li.branchId });
  const mine = new Set(splitSerials(li.serialNo));
  const held = await heldSerials(li.assetId, li.id, li.rentFrom, li.rentTo);
  const names = [...new Set([...known.map((k) => k.serial), ...mine, ...held.keys()])];
  const order = { selected: 0, available: 1, reserved: 2, out: 3, overdue: 4 };
  return names
    .map((serial): SerialOptionDTO => {
      if (mine.has(serial)) return { serial, state: "selected", rentoutId: null, backOn: null };
      const h = held.get(serial);
      return h ? { serial, ...h } : { serial, state: "available", rentoutId: null, backOn: null };
    })
    .sort((a, b) => order[a.state] - order[b.state] || a.serial.localeCompare(b.serial, undefined, { numeric: true }));
}

/** Serials of an asset on other active orders whose dates overlap, with how they are held. */
async function heldSerials(assetId: number, excludeLineId: number, from: Date, to: Date) {
  const lines = await prisma.rentoutLineItem.findMany({
    where: { assetId, id: { not: excludeLineId }, serialNo: { not: null }, rentout: { type: "rentout", status: { notIn: [...TERMINAL_STATUSES, "Draft", "Pending Cancel"] } } },
    include: { rentout: { select: { id: true, rentTo: true, status: true } } },
  });
  const today = todayInKolkata();
  const held = new Map<string, Omit<SerialOptionDTO, "serial">>();
  for (const l of lines) {
    const isOut = ["Delivered", "Ongoing", "Overdue", "Partially delivered"].includes(l.rentout.status);
    if (!isOut && !rangesOverlap(from, to, l.rentFrom, l.rentTo)) continue;
    const state: SerialOptionDTO["state"] = !isOut ? "reserved" : l.rentout.rentTo < today ? "overdue" : "out";
    for (const s of splitSerials(l.serialNo)) held.set(s, { state, rentoutId: l.rentout.id, backOn: isOut ? l.rentout.rentTo.toISOString() : null });
  }
  return held;
}

/** Choose the serial numbers for a line. Serials held by another overlapping order are refused. */
export async function setLineSerials(rentoutId: string, lineItemId: number, serials: string[]): Promise<void> {
  const r = await loadOrder(rentoutId);
  const li = r.lineItems.find((l) => l.id === lineItemId);
  if (!li) throw new HttpError(404, "That item isn't on this order");
  const clean = [...new Set(serials.map((s) => s.trim()).filter(Boolean))];
  if (clean.length > li.qty) throw new HttpError(400, `Pick at most ${li.qty} serial number(s) — the quantity on this line`);
  if (clean.some((s) => s.includes(","))) throw new HttpError(400, "Serial numbers can't contain commas");
  const held = await heldSerials(li.assetId, li.id, li.rentFrom, li.rentTo);
  const clash = clean.find((s) => held.has(s));
  if (clash) throw new HttpError(409, `${clash} is already on ${held.get(clash)!.rentoutId}`);
  await prisma.rentoutLineItem.update({ where: { id: li.id }, data: { serialNo: clean.length ? clean.join(", ") : null } });
}
