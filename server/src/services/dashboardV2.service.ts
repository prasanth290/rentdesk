import { prisma } from "../lib/prisma.js";
import { addDays, fromCents, todayInKolkata } from "@aeoncare/shared";
import type {
  BookingStatus,
  CountSliceDTO,
  DashboardOverviewDTO,
  DashboardTodayDTO,
  TodayOrderDTO,
  ExpenseSummaryDTO,
  RentoutBreakdownDTO,
  RentoutGroupBy,
  RentRevenueReportDTO,
  RevenuePeriod,
  TransferReportDTO,
} from "@aeoncare/shared";
import { OPEN_QUOTATION_STATUSES } from "@aeoncare/shared";
import { getFleetHealth } from "./fleetHealth.service.js";

/* ---------- date helpers (all dates are UTC-midnight, Kolkata calendar days) ---------- */

export interface DateRange {
  /** inclusive, YYYY-MM-DD */
  from?: string;
  /** inclusive, YYYY-MM-DD */
  to?: string;
}

function parseDay(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

/** Prisma filter for a DateTime column within an inclusive day range. Empty range = no filter. */
function dayRangeWhere(range: DateRange) {
  if (!range.from && !range.to) return undefined;
  return {
    ...(range.from ? { gte: parseDay(range.from) } : {}),
    ...(range.to ? { lt: addDays(parseDay(range.to), 1) } : {}),
  };
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

function revenuePeriodStart(period: RevenuePeriod): Date | undefined {
  const today = todayInKolkata();
  switch (period) {
    case "today":
      return today;
    case "week":
      return addDays(today, -today.getUTCDay());
    case "month":
      return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    case "year":
      return new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
    case "all":
      return undefined;
  }
}

/** The same stretch of the previous period, ending the same number of days in: [start, end). */
function previousStretch(period: RevenuePeriod): [Date, Date] | undefined {
  const today = todayInKolkata();
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const d = today.getUTCDate();
  switch (period) {
    case "today":
      return [addDays(today, -1), today];
    case "week": {
      const start = addDays(today, -today.getUTCDay() - 7);
      return [start, addDays(today, -6)];
    }
    case "month": {
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return [new Date(Date.UTC(y, m - 1, 1)), new Date(Date.UTC(y, m - 1, Math.min(d, lastDay) + 1))];
    }
    case "year":
      return [new Date(Date.UTC(y - 1, 0, 1)), new Date(Date.UTC(y - 1, m, d + 1))];
    case "all":
      return undefined;
  }
}

/** Net rent collected: payments minus refunds (deposits are held money, not income). */
function signedRent(p: { amountCents: number; paymentPurpose: string }) {
  if (p.paymentPurpose === "payment") return p.amountCents;
  if (p.paymentPurpose === "refund") return -p.amountCents;
  return 0;
}

/* ---------- KPI strip ---------- */

export async function getOverview(branchId: number | undefined, period: RevenuePeriod): Promise<DashboardOverviewDTO> {
  const branchWhere = branchId ? { branchId } : {};
  const today = todayInKolkata();
  const tomorrow = addDays(today, 1);
  const periodStart = revenuePeriodStart(period);
  const prev = previousStretch(period);

  const [total, deliveryToday, receiveToday, quotations, customers, payments, fleet, stockTotal, assets, prevPayments] = await Promise.all([
    prisma.rentout.count({ where: { ...branchWhere, type: "rentout" } }),
    prisma.rentout.count({
      where: { ...branchWhere, type: "rentout", rentFrom: { gte: today, lt: tomorrow }, status: { notIn: ["Cancelled", "Draft"] } },
    }),
    prisma.rentout.count({
      where: { ...branchWhere, type: "rentout", rentTo: { gte: today, lt: tomorrow }, status: { notIn: ["Cancelled", "Draft", "Completed"] } },
    }),
    prisma.rentout.count({ where: { ...branchWhere, type: "quotation", status: { in: OPEN_QUOTATION_STATUSES } } }),
    prisma.customer.count(),
    prisma.payment.findMany({
      where: {
        paymentPurpose: { in: ["payment", "refund"] },
        ...(periodStart ? { paymentDate: { gte: periodStart, lt: tomorrow } } : {}),
        rentout: { type: "rentout", ...branchWhere },
      },
      select: { amountCents: true, paymentPurpose: true },
    }),
    getFleetHealth(branchId),
    prisma.stock.aggregate({ where: { ...branchWhere, asset: { noInventoryTracking: false } }, _sum: { quantity: true } }),
    prisma.asset.count(),
    prev
      ? prisma.payment.findMany({
          where: { paymentPurpose: { in: ["payment", "refund"] }, paymentDate: { gte: prev[0], lt: prev[1] }, rentout: { type: "rentout", ...branchWhere } },
          select: { amountCents: true, paymentPurpose: true },
        })
      : Promise.resolve(null),
  ]);

  return {
    rentouts: { total, deliveryToday, receiveToday },
    quotations,
    customers,
    revenue: {
      period,
      amount: fromCents(payments.reduce((s, p) => s + signedRent(p), 0)),
      ...(prevPayments ? { previous: fromCents(prevPayments.reduce((s, p) => s + signedRent(p), 0)) } : {}),
    },
    stock: { available: fleet.available, total: stockTotal._sum.quantity ?? 0 },
    assets,
  };
}

/* ---------- Today panel: what needs doing now ---------- */

const OUT: BookingStatus[] = ["Delivered", "Partially delivered", "Ongoing", "Overdue"];
const TO_HAND_OVER: BookingStatus[] = ["Upcoming", "Postponed", "Partially delivered"];
const TODAY_LIMIT = 5;

export async function getToday(branchId: number | undefined): Promise<DashboardTodayDTO> {
  const branchWhere = branchId ? { branchId } : {};
  const today = todayInKolkata();
  const tomorrow = addDays(today, 1);
  const select = { id: true, status: true, rentFrom: true, rentFromTime: true, rentTo: true, rentToTime: true, customer: { select: { name: true } } } as const;
  type Row = { id: string; status: string; rentFrom: Date; rentFromTime: string | null; rentTo: Date; rentToTime: string | null; customer: { name: string } | null };
  const toItem = (r: Row, which: "from" | "to"): TodayOrderDTO => ({
    id: r.id,
    customerName: r.customer?.name ?? "—",
    day: dayKey(which === "from" ? r.rentFrom : r.rentTo),
    time: which === "from" ? r.rentFromTime : r.rentToTime,
    status: r.status as BookingStatus,
  });

  const handoverWhere = { ...branchWhere, type: "rentout", status: { in: TO_HAND_OVER }, rentFrom: { lt: tomorrow } };
  const returnsWhere = { ...branchWhere, type: "rentout", status: { in: OUT }, rentTo: { gte: today, lt: tomorrow } };
  const overdueWhere = { ...branchWhere, type: "rentout", status: { in: OUT }, rentTo: { lt: today } };

  const [handover, handoverCount, returns, returnsCount, overdue, overdueCount, billed] = await Promise.all([
    prisma.rentout.findMany({ where: handoverWhere, select, orderBy: [{ rentFrom: "asc" }, { rentFromTime: "asc" }], take: TODAY_LIMIT }),
    prisma.rentout.count({ where: handoverWhere }),
    prisma.rentout.findMany({ where: returnsWhere, select, orderBy: [{ rentToTime: "asc" }], take: TODAY_LIMIT }),
    prisma.rentout.count({ where: returnsWhere }),
    prisma.rentout.findMany({ where: overdueWhere, select, orderBy: { rentTo: "asc" }, take: TODAY_LIMIT }),
    prisma.rentout.count({ where: overdueWhere }),
    // Money still owed on orders that have gone out or finished.
    prisma.rentout.findMany({
      where: { ...branchWhere, type: "rentout", status: { in: [...OUT, "Completed"] } },
      select: { ...select, pricing: { select: { grandTotalCents: true } }, payments: { select: { amountCents: true, paymentPurpose: true } } },
    }),
  ]);

  const owing = billed
    .map((r) => ({ r, balance: (r.pricing?.grandTotalCents ?? 0) - r.payments.reduce((s, p) => s + signedRent(p), 0) }))
    .filter((x) => x.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  return {
    handover: { count: handoverCount, items: handover.map((r) => ({ ...toItem(r, "from"), late: r.rentFrom < today })) },
    returns: { count: returnsCount, items: returns.map((r) => toItem(r, "to")) },
    overdue: { count: overdueCount, items: overdue.map((r) => toItem(r, "to")) },
    balances: {
      count: owing.length,
      totalCents: owing.reduce((s, x) => s + x.balance, 0),
      items: owing.slice(0, TODAY_LIMIT).map((x) => ({ ...toItem(x.r, "to"), balanceCents: x.balance })),
    },
  };
}

/* ---------- Revenue report: collected vs unpaid, grouped by rent date ---------- */

export interface RentRevenueFilters extends DateRange {
  branchId?: number;
  /** a booking status, or "all_others" (everything except Cancelled, the default) */
  status?: string;
}

export async function getRentRevenue(f: RentRevenueFilters): Promise<RentRevenueReportDTO> {
  const status = f.status && f.status !== "all_others" ? { status: f.status } : { status: { notIn: ["Cancelled", "Draft"] } };
  const rentouts = await prisma.rentout.findMany({
    where: {
      type: "rentout",
      ...(f.branchId ? { branchId: f.branchId } : {}),
      ...status,
      ...(dayRangeWhere(f) ? { rentFrom: dayRangeWhere(f) } : {}),
    },
    select: {
      rentFrom: true,
      pricing: { select: { grandTotalCents: true } },
      payments: { select: { amountCents: true, paymentPurpose: true } },
    },
    orderBy: { rentFrom: "asc" },
  });

  const buckets = new Map<string, { revenue: number; balance: number }>();
  let revenue = 0;
  let billed = 0;
  for (const r of rentouts) {
    const paid = r.payments.reduce((s, p) => s + signedRent(p), 0);
    const grand = r.pricing?.grandTotalCents ?? 0;
    const key = dayKey(r.rentFrom);
    const b = buckets.get(key) ?? { revenue: 0, balance: 0 };
    b.revenue += paid;
    b.balance += grand - paid;
    buckets.set(key, b);
    revenue += paid;
    billed += grand;
  }

  return {
    points: [...buckets.entries()].map(([date, b]) => ({ date, revenue: fromCents(b.revenue), balance: fromCents(b.balance) })),
    totalRevenue: fromCents(revenue),
    totalBalance: fromCents(billed - revenue),
    totalBilled: fromCents(billed),
  };
}

/* ---------- Rentout report: counts by status / creator / assignee ---------- */

export interface RentoutBreakdownFilters extends DateRange {
  branchId?: number;
  groupBy: RentoutGroupBy;
  customerId?: number;
}

export async function getRentoutBreakdown(f: RentoutBreakdownFilters): Promise<RentoutBreakdownDTO> {
  const rentouts = await prisma.rentout.findMany({
    where: {
      type: "rentout",
      ...(f.branchId ? { branchId: f.branchId } : {}),
      ...(f.customerId ? { customerId: f.customerId } : {}),
      ...(dayRangeWhere(f) ? { rentFrom: dayRangeWhere(f) } : {}),
    },
    select: { status: true, createdBy: { select: { name: true } }, assignedTo: { select: { name: true } } },
  });

  const counts = new Map<string, number>();
  for (const r of rentouts) {
    const label =
      f.groupBy === "status" ? r.status : f.groupBy === "createdBy" ? (r.createdBy?.name ?? "Unassigned") : (r.assignedTo?.name ?? "Unassigned");
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return { groupBy: f.groupBy, total: rentouts.length, slices: toSlices(counts) };
}

function toSlices(counts: Map<string, number>): CountSliceDTO[] {
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

/* ---------- Transfer order report ---------- */

export async function getTransferReport(f: DateRange & { branchId?: number }): Promise<TransferReportDTO> {
  const orders = await prisma.transferOrder.findMany({
    where: {
      ...(f.branchId ? { OR: [{ fromBranchId: f.branchId }, { toBranchId: f.branchId }] } : {}),
      ...(dayRangeWhere(f) ? { orderDate: dayRangeWhere(f) } : {}),
    },
    select: { orderDate: true, status: true, fromBranch: { select: { name: true } }, toBranch: { select: { name: true } } },
    orderBy: { orderDate: "asc" },
  });

  const STATUS_LABEL: Record<string, string> = {
    draft: "Open",
    in_transit: "In transit",
    partially_delivered: "Awaiting delivery",
    delivered: "Awaiting delivery",
    received: "Completed",
  };

  const byStatus = new Map<string, number>();
  const byRoute = new Map<string, number>();
  const bySender = new Map<string, number>();
  const byReceiver = new Map<string, number>();
  const overTime = new Map<string, number>();
  const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

  for (const o of orders) {
    bump(byStatus, STATUS_LABEL[o.status] ?? o.status);
    bump(byRoute, `${o.fromBranch.name} → ${o.toBranch.name}`);
    bump(bySender, o.fromBranch.name);
    bump(byReceiver, o.toBranch.name);
    bump(overTime, dayKey(o.orderDate));
  }

  return {
    open: byStatus.get("Open") ?? 0,
    inTransit: byStatus.get("In transit") ?? 0,
    awaitingDelivery: byStatus.get("Awaiting delivery") ?? 0,
    completed: byStatus.get("Completed") ?? 0,
    total: orders.length,
    overTime: [...overTime.entries()].map(([date, count]) => ({ date, count })),
    standings: { status: toSlices(byStatus), route: toSlices(byRoute), sender: toSlices(bySender), receiver: toSlices(byReceiver) },
  };
}

/* ---------- Expense summary ---------- */

export async function getExpenseSummary(f: DateRange & { categoryIds?: number[] }): Promise<ExpenseSummaryDTO> {
  const categoryWhere = f.categoryIds?.length ? { categoryId: { in: f.categoryIds } } : {};
  const range = dayRangeWhere(f);

  // Previous period = the same number of days immediately before `from`.
  let previousRange: ReturnType<typeof dayRangeWhere>;
  if (f.from && f.to) {
    const days = Math.round((parseDay(f.to).getTime() - parseDay(f.from).getTime()) / 86_400_000) + 1;
    previousRange = { gte: addDays(parseDay(f.from), -days), lt: parseDay(f.from) };
  }

  const [expenses, previous] = await Promise.all([
    prisma.expense.findMany({
      where: { ...categoryWhere, ...(range ? { expenseDate: range } : {}) },
      select: { expenseDate: true, amountCents: true, category: { select: { name: true } }, user: { select: { name: true } } },
      orderBy: { expenseDate: "asc" },
    }),
    previousRange
      ? prisma.expense.aggregate({ where: { ...categoryWhere, expenseDate: previousRange }, _sum: { amountCents: true } })
      : Promise.resolve(null),
  ]);

  const overTime = new Map<string, number>();
  const byCategory = new Map<string, number>();
  const byPerson = new Map<string, number>();
  let total = 0;
  for (const e of expenses) {
    const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + e.amountCents);
    add(overTime, dayKey(e.expenseDate));
    add(byCategory, e.category?.name ?? "Uncategorized");
    add(byPerson, e.user?.name ?? "Unassigned");
    total += e.amountCents;
  }

  const amounts = (m: Map<string, number>) =>
    [...m.entries()].map(([label, cents]) => ({ label, amount: fromCents(cents) })).sort((a, b) => b.amount - a.amount);

  return {
    totalSpent: fromCents(total),
    previousTotal: fromCents(previous?._sum.amountCents ?? 0),
    entries: expenses.length,
    averagePerEntry: expenses.length ? fromCents(Math.round(total / expenses.length)) : 0,
    overTime: [...overTime.entries()].map(([date, cents]) => ({ date, amount: fromCents(cents) })),
    byCategory: amounts(byCategory),
    byPerson: amounts(byPerson),
  };
}
