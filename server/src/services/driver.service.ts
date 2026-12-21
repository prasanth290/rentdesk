import { settleFromHandover } from "./rentoutFlow.service.js";
import { addDays, todayInKolkata } from "@aeoncare/shared";
import type { BookingStatus, DriverJobDetailDTO, DriverJobDTO, HandoverDTO, JobKind, PaymentMode } from "@aeoncare/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { currentTenant, tenantCan } from "../lib/tenant.js";
import { HttpError } from "../lib/httpError.js";
import { updateRentoutDetails } from "./rentouts.service.js";
import { recordPayment } from "./payments.service.js";

/** Rentouts waiting to go out to the customer. */
const AWAITING_DELIVERY: BookingStatus[] = ["Upcoming", "Postponed", "Partially delivered"];
/** Rentouts out with the customer, to be collected back. */
const AWAITING_PICKUP: BookingStatus[] = ["Delivered", "Ongoing", "Overdue"];

const jobInclude = {
  customer: { include: { addresses: true } },
  branch: true,
  driver: true,
  lineItems: { include: { asset: true } },
  pricing: true,
  payments: true,
} satisfies Prisma.RentoutInclude;
type JobRow = Prisma.RentoutGetPayload<{ include: typeof jobInclude }>;

export type JobScope = "mine" | "all" | "unassigned";

/** Drivers only ever see the jobs given to them; everyone else can look at the whole board. */
function effectiveScope(requested: JobScope): JobScope {
  return currentTenant().role === "driver" ? "mine" : requested;
}

function kindOf(status: string): JobKind | null {
  if (AWAITING_DELIVERY.includes(status as BookingStatus)) return "delivery";
  if (AWAITING_PICKUP.includes(status as BookingStatus)) return "pickup";
  return null;
}

function dueDateOf(r: JobRow, kind: JobKind): Date {
  return kind === "delivery" ? (r.transportDate ?? r.rentFrom) : r.rentTo;
}

function addressOf(r: JobRow): string | null {
  if (r.shippingAddress?.trim()) return r.shippingAddress.trim();
  const a = r.customer.addresses.find((x) => x.isShippingAddress) ?? r.customer.addresses[0];
  if (!a) return r.billingAddress?.trim() || null;
  return [a.addressLine1, a.addressLine2, a.landmark, a.city, a.state, a.zipCode].filter((x) => x && x.trim()).join(", ");
}

function money(r: JobRow) {
  let paid = 0;
  let deposited = 0;
  for (const p of r.payments) {
    if (p.paymentPurpose === "payment") paid += p.amountCents;
    if (p.paymentPurpose === "refund") paid -= p.amountCents;
    if (p.paymentPurpose === "deposit") deposited += p.amountCents;
    if (p.paymentPurpose === "deposit_refund") deposited -= p.amountCents;
  }
  const grand = r.pricing?.grandTotalCents ?? 0;
  const depositTotal = r.pricing?.depositTotalCents ?? 0;
  return { grand, paid, deposited, balanceDue: Math.max(0, grand - paid), depositDue: Math.max(0, depositTotal - deposited) };
}

function toJob(r: JobRow, kind: JobKind, viewDay: Date): DriverJobDTO {
  const due = dueDateOf(r, kind);
  const items = r.lineItems;
  const summary = items
    .slice(0, 3)
    .map((li) => (li.qty > 1 ? `${li.asset.name} ×${li.qty}` : li.asset.name))
    .join(", ");
  return {
    rentoutId: r.id,
    kind,
    dueDate: due.toISOString(),
    dueTime: kind === "delivery" ? (r.transportDate ? r.transportTime : r.rentFromTime) ?? r.rentFromTime : r.rentToTime,
    late: due.getTime() < viewDay.getTime(),
    status: r.status,
    customerName: r.customer.name,
    customerMobile: r.customer.mobile,
    address: addressOf(r),
    transportType: r.transportType,
    itemCount: items.reduce((n, li) => n + li.qty, 0),
    itemsSummary: items.length > 3 ? `${summary} +${items.length - 3} more` : summary,
    balanceDueCents: money(r).balanceDue,
    driverId: r.driverId,
    driverName: r.driver?.name ?? null,
    branchName: r.branch.name,
  };
}

function parseDay(date?: string): Date {
  if (!date) return todayInKolkata();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new HttpError(400, "Date must look like 2026-12-19");
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/**
 * Everything due on `date` or earlier that is still not done: deliveries not yet handed over and
 * pickups not yet collected. Late jobs (due before `date`) are included so nothing slips.
 */
export async function listJobs(opts: { date?: string; scope?: JobScope; branchId?: number }): Promise<DriverJobDTO[]> {
  const day = parseDay(opts.date);
  const scope = effectiveScope(opts.scope ?? "all");
  const me = currentTenant().userId;
  const rows = await prisma.rentout.findMany({
    where: {
      type: "rentout",
      status: { in: [...AWAITING_DELIVERY, ...AWAITING_PICKUP] },
      ...(scope === "mine" ? { driverId: me } : scope === "unassigned" ? { driverId: null } : {}),
      ...(opts.branchId ? { branchId: opts.branchId } : {}),
    },
    include: jobInclude,
  });
  const end = addDays(day, 1).getTime();
  const jobs: DriverJobDTO[] = [];
  for (const r of rows) {
    const kind = kindOf(r.status);
    if (!kind || dueDateOf(r, kind).getTime() >= end) continue;
    jobs.push(toJob(r, kind, day));
  }
  return jobs.sort(
    (a, b) => Number(b.late) - Number(a.late) || a.dueDate.localeCompare(b.dueDate) || a.customerName.localeCompare(b.customerName),
  );
}

async function loadJob(rentoutId: string): Promise<JobRow> {
  const r = await prisma.rentout.findFirst({ where: { id: rentoutId, type: "rentout" }, include: jobInclude });
  const t = currentTenant();
  if (!r || (t.role === "driver" && r.driverId !== t.userId)) throw new HttpError(404, "Job not found");
  return r;
}

function toHandover(h: Prisma.RentoutHandoverGetPayload<{ include: { createdBy: true } }>): HandoverDTO {
  let photos: string[] = [];
  try {
    const v = JSON.parse(h.photoUrls);
    if (Array.isArray(v)) photos = v.filter((x): x is string => typeof x === "string");
  } catch {
    /* keep empty */
  }
  return {
    id: h.id,
    kind: h.kind as JobKind,
    resultStatus: h.resultStatus,
    receivedBy: h.receivedBy,
    note: h.note,
    signatureUrl: h.signatureUrl,
    photoUrls: photos,
    collectedCents: h.collectedCents,
    createdByName: h.createdBy?.name ?? null,
    createdAt: h.createdAt.toISOString(),
  };
}

export async function getJob(rentoutId: string): Promise<DriverJobDetailDTO> {
  const r = await loadJob(rentoutId);
  const kind = kindOf(r.status) ?? (r.status === "Completed" ? "pickup" : "delivery");
  const handovers = await prisma.rentoutHandover.findMany({
    where: { rentoutId },
    include: { createdBy: true },
    orderBy: { createdAt: "desc" },
  });
  const m = money(r);
  return {
    ...toJob(r, kind, todayInKolkata()),
    notes: r.notes,
    rentFrom: r.rentFrom.toISOString(),
    rentTo: r.rentTo.toISOString(),
    rentFromTime: r.rentFromTime,
    rentToTime: r.rentToTime,
    grandTotalCents: m.grand,
    paidCents: m.paid,
    depositDueCents: m.depositDue,
    depositedCents: m.deposited,
    items: r.lineItems.map((li) => ({ id: li.id, assetName: li.asset.name, qty: li.qty, serialNo: li.serialNo, comment: li.comment })),
    handovers: handovers.map(toHandover),
  };
}

export interface HandoverInput {
  kind: JobKind;
  result: "Delivered" | "Partially delivered" | "Completed";
  receivedBy?: string | null;
  note?: string | null;
  collectCents?: number;
  collectPurpose?: "payment" | "deposit";
  collectMode?: PaymentMode;
  signatureUrl?: string | null;
  photoUrls: string[];
}

/** Finish a delivery or pickup at the door: move the rentout on, record any money collected, keep the proof. */
export async function completeHandover(rentoutId: string, input: HandoverInput): Promise<DriverJobDetailDTO> {
  const r = await loadJob(rentoutId);
  const t = currentTenant();
  const kind = kindOf(r.status);

  if (input.kind === "delivery") {
    if (kind !== "delivery") throw new HttpError(409, `This order is "${r.status}", so it can't be delivered now`);
    if (input.result === "Completed") throw new HttpError(400, "A delivery ends as Delivered or Partially delivered");
    if (!input.signatureUrl) throw new HttpError(400, "Ask the customer to sign before finishing the delivery");
  } else {
    if (kind !== "pickup" && r.status !== "Partially delivered") {
      throw new HttpError(409, `This order is "${r.status}", so there is nothing to pick up`);
    }
    if (input.result !== "Completed") throw new HttpError(400, "A pickup ends as Completed");
  }

  const collect = input.collectCents ?? 0;
  if (collect > 0 && !tenantCan("payments.record")) throw new HttpError(403, "Your role doesn't allow recording payments");
  if (collect > 0 && !input.collectMode) throw new HttpError(400, "Choose how the customer paid");

  await updateRentoutDetails(rentoutId, { status: input.result });
  await settleFromHandover(rentoutId, input.kind, input.result, input.photoUrls);

  if (collect > 0) {
    const me = await prisma.user.findUnique({ where: { id: t.userId ?? -1 }, select: { name: true } });
    await recordPayment(rentoutId, input.collectPurpose ?? "payment", {
      amountCents: collect,
      paymentDate: todayInKolkata().toISOString(),
      paidBy: input.receivedBy?.trim() || r.customer.name,
      paymentMode: input.collectMode!,
      notes: `Collected at ${input.kind} by ${me?.name ?? "driver"}`,
    });
  }

  await prisma.rentoutHandover.create({
    data: {
      rentoutId,
      kind: input.kind,
      resultStatus: input.result,
      receivedBy: input.receivedBy?.trim() || null,
      note: input.note?.trim() || null,
      signatureUrl: input.signatureUrl ?? null,
      photoUrls: JSON.stringify(input.photoUrls),
      collectedCents: collect,
      createdById: t.userId,
    },
  });

  return getJob(rentoutId);
}

/** Give a job to a driver (or take it back). Only people who can edit rentals may dispatch. */
export async function assignDriver(rentoutId: string, driverId: number | null): Promise<DriverJobDetailDTO> {
  const t = currentTenant();
  if (!tenantCan("rentals.edit")) throw new HttpError(403, "Your role doesn't allow this. Ask an owner or admin.");
  if (driverId !== null) {
    const u = await prisma.user.findFirst({ where: { id: driverId, active: true } });
    if (!u) throw new HttpError(404, "Team member not found");
  }
  await updateRentoutDetails(rentoutId, { driverId });
  return getJob(rentoutId);
}

/** People a job can be given to: drivers first, then anyone else active with a login. */
export async function listAssignees() {
  const users = await prisma.user.findMany({
    where: { active: true, email: { not: null }, passwordHash: { not: null } },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
  return users.sort((a, b) => Number(b.role === "driver") - Number(a.role === "driver"));
}
