/**
 * Phase 4 reports: rent report (grouped), profit & loss, asset performance.
 * All dates are UTC-midnight Kolkata calendar days; all money is in cents.
 */
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import {
  addDays,
  diffInDays,
  todayInKolkata,
  type AssetHealth,
  type AssetPerformanceDTO,
  type AssetPerformanceRowDTO,
  type BookingStatus,
  type PnlBasis,
  type PnlTransactionDTO,
  type ProfitLossDTO,
  type RentReportDTO,
  type RentReportGroup,
  type RentReportRowDTO,
} from "@aeoncare/shared";

const parseDay = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`);
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
/** Inclusive day range → Prisma filter (end is exclusive next day). */
const dayWhere = (from: string, to: string) => ({ gte: parseDay(from), lt: addDays(parseDay(to), 1) });

function checkRange(from: string, to: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new HttpError(400, "from and to must be YYYY-MM-DD");
  if (from > to) throw new HttpError(400, "from must be on or before to");
  if (diffInDays(parseDay(to), parseDay(from)) > 3700) throw new HttpError(400, "Range is too long (max ~10 years)");
}

/** Net money on an order, from its payment rows. */
function moneyOf(payments: { amountCents: number; paymentPurpose: string }[]) {
  let paid = 0;
  let deposit = 0;
  for (const p of payments) {
    if (p.paymentPurpose === "payment") paid += p.amountCents;
    else if (p.paymentPurpose === "refund") paid -= p.amountCents;
    else if (p.paymentPurpose === "deposit") deposit += p.amountCents;
    else if (p.paymentPurpose === "deposit_refund") deposit -= p.amountCents;
  }
  return { paid, deposit };
}

function discountOf(p: { rentAmountCents: number; discountType: string | null; discountValue: number } | null) {
  if (!p || !p.discountType || !p.discountValue) return 0;
  if (p.discountType === "percent") return Math.round((p.rentAmountCents * p.discountValue) / 10000);
  return p.discountValue;
}

/* ------------------------------------------------------------------ rent report */

export interface RentReportFilters {
  from: string;
  to: string;
  groupBy: RentReportGroup;
  branchId?: number;
  customerId?: number;
  assignedToId?: number;
  status?: BookingStatus[];
  includeCancelled?: boolean;
}

export async function getRentReport(f: RentReportFilters): Promise<RentReportDTO> {
  checkRange(f.from, f.to);
  const statusFilter = f.status?.length ? f.status : undefined;
  const orders = await prisma.rentout.findMany({
    where: {
      type: "rentout",
      rentFrom: dayWhere(f.from, f.to),
      ...(f.branchId ? { branchId: f.branchId } : {}),
      ...(f.customerId ? { customerId: f.customerId } : {}),
      ...(f.assignedToId ? { assignedToId: f.assignedToId } : {}),
      ...(statusFilter
        ? { status: { in: f.includeCancelled ? statusFilter : statusFilter.filter((s) => s !== "Cancelled") } }
        : // Unfinished drafts aren't orders yet; cancelled ones only when asked for.
          { status: { notIn: f.includeCancelled ? ["Draft"] : ["Draft", "Cancelled"] } }),
    },
    include: {
      customer: { select: { name: true, mobile: true } },
      assignedTo: { select: { name: true } },
      branch: { select: { name: true } },
      pricing: true,
      payments: { select: { amountCents: true, paymentPurpose: true } },
      lineItems: { select: { assetId: true, totalPriceCents: true, asset: { select: { name: true } } } },
    },
    orderBy: { rentFrom: "asc" },
  });

  const orderRows: (RentReportRowDTO & { _assets: { key: string; label: string; share: number }[] })[] = orders.map((o) => {
    const { paid, deposit } = moneyOf(o.payments);
    const grand = o.pricing?.grandTotalCents ?? 0;
    const lineTotal = o.lineItems.reduce((s, l) => s + l.totalPriceCents, 0);
    return {
      key: o.id,
      label: o.id,
      orders: 1,
      rentoutId: o.id,
      customerName: o.customer.name,
      mobile: o.customer.mobile,
      assignedTo: o.assignedTo?.name ?? null,
      branchName: o.branch.name,
      status: o.status as BookingStatus,
      rentFrom: dayKey(o.rentFrom),
      rentTo: dayKey(o.rentTo),
      days: Math.max(1, diffInDays(o.rentTo, o.rentFrom)),
      grandTotalCents: grand,
      paidCents: paid,
      balanceCents: grand - paid,
      depositCents: deposit,
      discountCents: discountOf(o.pricing),
      // For grouping by asset, an order's money is split by each line's share of the rent.
      _assets: o.lineItems.map((l) => ({
        key: String(l.assetId),
        label: l.asset.name,
        share: lineTotal > 0 ? l.totalPriceCents / lineTotal : 1 / o.lineItems.length,
      })),
    };
  });

  const sumInto = (acc: Omit<RentReportRowDTO, "key" | "label">, r: RentReportRowDTO, share = 1) => {
    acc.orders += r.orders;
    acc.days += Math.round(r.days * share);
    acc.grandTotalCents += Math.round(r.grandTotalCents * share);
    acc.paidCents += Math.round(r.paidCents * share);
    acc.balanceCents += Math.round(r.balanceCents * share);
    acc.depositCents += Math.round(r.depositCents * share);
    acc.discountCents += Math.round(r.discountCents * share);
  };
  const zero = () => ({ orders: 0, days: 0, grandTotalCents: 0, paidCents: 0, balanceCents: 0, depositCents: 0, discountCents: 0 });

  const totals = zero();
  for (const r of orderRows) sumInto(totals, r);

  let rows: RentReportRowDTO[];
  if (f.groupBy === "order") {
    rows = orderRows.map(({ _assets, ...r }) => r); // eslint-disable-line @typescript-eslint/no-unused-vars
  } else {
    const groups = new Map<string, RentReportRowDTO>();
    const add = (key: string, label: string, r: RentReportRowDTO, share = 1) => {
      const g = groups.get(key) ?? { key, label, ...zero() };
      sumInto(g, r, share);
      groups.set(key, g);
    };
    for (const r of orderRows) {
      if (f.groupBy === "customer") add(r.customerName!, r.customerName!, r);
      else if (f.groupBy === "assignee") add(r.assignedTo ?? "—", r.assignedTo ?? "Unassigned", r);
      else if (f.groupBy === "status") add(r.status!, r.status!, r);
      else if (f.groupBy === "branch") add(r.branchName!, r.branchName!, r);
      else if (f.groupBy === "asset") {
        if (!r._assets.length) add("none", "No assets", r);
        // Each order counts once per asset it contains; money is split by line share.
        for (const a of r._assets) add(a.key, a.label, { ...r, orders: 1 }, a.share);
      }
    }
    rows = [...groups.values()].sort((a, b) => b.grandTotalCents - a.grandTotalCents);
  }
  return { groupBy: f.groupBy, rows, totals };
}

/* ------------------------------------------------------------------ profit & loss */

async function pnlTotals(from: string, to: string, basis: PnlBasis, branchId?: number) {
  const range = dayWhere(from, to);
  const branch = branchId ? { rentout: { branchId } } : {};
  const [payments, expenses, billed] = await Promise.all([
    prisma.payment.findMany({
      where: { paymentDate: range, paymentPurpose: { in: ["payment", "refund"] }, rentout: { type: "rentout", ...(branchId ? { branchId } : {}) } },
      select: { id: true, amountCents: true, paymentPurpose: true, paymentDate: true, rentoutId: true, paymentMode: true, paidBy: true },
      orderBy: { paymentDate: "asc" },
    }),
    prisma.expense.findMany({
      where: { expenseDate: range, ...(branchId ? { OR: [{ rentoutId: null }, branch] } : {}) },
      select: { number: true, title: true, amountCents: true, expenseDate: true, category: { select: { name: true } }, rentoutId: true },
      orderBy: { expenseDate: "asc" },
    }),
    basis === "billed"
      ? prisma.rentout.findMany({
          where: { type: "rentout", status: { notIn: ["Cancelled", "Draft"] }, rentFrom: range, ...(branchId ? { branchId } : {}) },
          select: { id: true, rentFrom: true, pricing: { select: { grandTotalCents: true } }, customer: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const refunds = payments.filter((p) => p.paymentPurpose === "refund");
  const received = payments.filter((p) => p.paymentPurpose === "payment");
  const incomeCents =
    basis === "billed" ? billed.reduce((s, r) => s + (r.pricing?.grandTotalCents ?? 0), 0) : received.reduce((s, p) => s + p.amountCents, 0);
  const refundCents = refunds.reduce((s, p) => s + p.amountCents, 0);
  const expenseCents = expenses.reduce((s, e) => s + e.amountCents, 0);
  return { payments, received, refunds, expenses, billed, incomeCents, refundCents, expenseCents };
}

/**
 * The period to compare against. Whole calendar months (a month, quarter, year) compare with the
 * same number of whole months before; any other range with the same number of days just before.
 */
function previousPeriod(from: string, to: string, days: number) {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const lastOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (fd === 1 && td === lastOfMonth(ty, tm)) {
    const months = (ty - fy) * 12 + (tm - fm) + 1;
    const start = new Date(Date.UTC(fy, fm - 1 - months, 1));
    const end = new Date(Date.UTC(fy, fm - 1, 0));
    return { prevFrom: dayKey(start), prevTo: dayKey(end) };
  }
  return { prevFrom: dayKey(addDays(parseDay(from), -days)), prevTo: dayKey(addDays(parseDay(from), -1)) };
}

export async function getProfitLoss(from: string, to: string, basis: PnlBasis, branchId?: number, months = 6): Promise<ProfitLossDTO> {
  checkRange(from, to);
  const days = diffInDays(parseDay(to), parseDay(from)) + 1;
  const { prevFrom, prevTo } = previousPeriod(from, to, days);

  const [cur, prev] = await Promise.all([pnlTotals(from, to, basis, branchId), pnlTotals(prevFrom, prevTo, basis, branchId)]);

  const moneyOut = (t: typeof cur) => t.refundCents + t.expenseCents;
  const costsByCategory = new Map<string, number>();
  for (const e of cur.expenses) costsByCategory.set(e.category?.name ?? "Uncategorised", (costsByCategory.get(e.category?.name ?? "Uncategorised") ?? 0) + e.amountCents);

  const transactions: PnlTransactionDTO[] = [
    ...(basis === "billed"
      ? cur.billed.map((r) => ({ date: dayKey(r.rentFrom), kind: "income" as const, reference: r.id, description: `Order billed · ${r.customer.name}`, amountCents: r.pricing?.grandTotalCents ?? 0 }))
      : cur.received.map((p) => ({ date: dayKey(p.paymentDate), kind: "income" as const, reference: p.rentoutId, description: `Payment${p.paidBy ? ` from ${p.paidBy}` : ""} · ${p.paymentMode}`, amountCents: p.amountCents }))),
    ...cur.refunds.map((p) => ({ date: dayKey(p.paymentDate), kind: "refund" as const, reference: p.rentoutId, description: "Refund to customer", amountCents: -p.amountCents })),
    ...cur.expenses.map((e) => ({
      date: dayKey(e.expenseDate),
      kind: "expense" as const,
      reference: e.number,
      description: [e.category?.name, e.title].filter(Boolean).join(" · ") || "Expense",
      amountCents: -e.amountCents,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // Balances held right now (not limited to the period).
  const open = await prisma.rentout.findMany({
    where: { type: "rentout", status: { notIn: ["Cancelled", "Draft"] }, ...(branchId ? { branchId } : {}) },
    select: { pricing: { select: { grandTotalCents: true } }, payments: { select: { amountCents: true, paymentPurpose: true } } },
  });
  let toCollect = 0;
  let toCollectOrders = 0;
  let depositsHeld = 0;
  for (const o of open) {
    const { paid, deposit } = moneyOf(o.payments);
    const due = (o.pricing?.grandTotalCents ?? 0) - paid;
    if (due > 0) {
      toCollect += due;
      toCollectOrders += 1;
    }
    depositsHeld += Math.max(0, deposit);
  }

  // Month-by-month series ending with the month that contains `to`.
  const end = parseDay(to);
  const series: ProfitLossDTO["months"] = [];
  for (let i = months - 1; i >= 0; i--) {
    const mStart = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1));
    const mEnd = new Date(Date.UTC(mStart.getUTCFullYear(), mStart.getUTCMonth() + 1, 0));
    const t = await pnlTotals(dayKey(mStart), dayKey(mEnd), basis, branchId);
    series.push({ month: dayKey(mStart).slice(0, 7), moneyInCents: t.incomeCents, moneyOutCents: moneyOut(t), profitCents: t.incomeCents - moneyOut(t) });
  }

  return {
    from,
    to,
    basis,
    moneyInCents: cur.incomeCents,
    moneyOutCents: moneyOut(cur),
    profitCents: cur.incomeCents - moneyOut(cur),
    previous: { from: prevFrom, to: prevTo, moneyInCents: prev.incomeCents, moneyOutCents: moneyOut(prev), profitCents: prev.incomeCents - moneyOut(prev) },
    income: [{ label: basis === "billed" ? "Rent orders billed" : "Rent payments received", amountCents: cur.incomeCents }],
    costs: [
      ...(cur.refundCents ? [{ label: "Refunds to customers", amountCents: cur.refundCents }] : []),
      ...[...costsByCategory.entries()].sort((a, b) => b[1] - a[1]).map(([label, amountCents]) => ({ label, amountCents })),
    ],
    transactions,
    toCollectCents: toCollect,
    toCollectOrders,
    depositsHeldCents: depositsHeld,
    months: series,
  };
}

/* ------------------------------------------------------------------ asset performance */

const TREND_BUCKETS = 8;

function health(utilisation: number, rentals: number): AssetHealth {
  if (rentals === 0) return "Idle";
  if (utilisation > 0.85) return "Over-used";
  if (utilisation >= 0.4) return "Healthy";
  return "Low use";
}

/** Days of [aFrom, aTo) that fall inside [bFrom, bTo). */
function overlapDays(aFrom: Date, aTo: Date, bFrom: Date, bTo: Date) {
  const s = Math.max(aFrom.getTime(), bFrom.getTime());
  const e = Math.min(aTo.getTime(), bTo.getTime());
  return Math.max(0, (e - s) / 86_400_000);
}

/** Most units out at the same moment, by sweeping start/end events. */
function peakConcurrent(lines: { qty: number; rentFrom: Date; rentTo: Date }[]) {
  const ev = lines.flatMap((l) => [
    { t: l.rentFrom.getTime(), d: l.qty },
    { t: l.rentTo.getTime(), d: -l.qty },
  ]);
  ev.sort((a, b) => a.t - b.t || a.d - b.d); // ends before starts at the same instant
  let cur = 0;
  let peak = 0;
  for (const e of ev) peak = Math.max(peak, (cur += e.d));
  return peak;
}

export async function getAssetPerformance(from: string, to: string, branchId?: number): Promise<AssetPerformanceDTO> {
  checkRange(from, to);
  const pStart = parseDay(from);
  const pEnd = addDays(parseDay(to), 1); // exclusive
  const days = diffInDays(pEnd, pStart);
  const today = todayInKolkata();

  const [assets, lines] = await Promise.all([
    prisma.asset.findMany({
      select: { id: true, name: true, noInventoryTracking: true, category: { select: { name: true } }, stocks: { select: { branchId: true, quantity: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.rentoutLineItem.findMany({
      where: {
        rentFrom: { lt: pEnd },
        rentTo: { gt: pStart },
        ...(branchId ? { branchId } : {}),
        rentout: { type: "rentout", status: { notIn: ["Cancelled", "Draft"] } },
      },
      select: { assetId: true, rentoutId: true, qty: true, rentFrom: true, rentTo: true, totalPriceCents: true },
    }),
  ]);

  // Last rented: most recent start on or before today, across all time.
  const last = await prisma.rentoutLineItem.groupBy({
    by: ["assetId"],
    where: { rentFrom: { lte: today }, rentout: { type: "rentout", status: { notIn: ["Cancelled", "Draft"] } }, ...(branchId ? { branchId } : {}) },
    _max: { rentFrom: true },
  });
  const lastByAsset = new Map(last.map((l) => [l.assetId, l._max.rentFrom]));

  const bucketLen = days / TREND_BUCKETS;
  const rows: AssetPerformanceRowDTO[] = assets.map((a) => {
    const stock = branchId ? a.stocks.filter((s) => s.branchId === branchId) : a.stocks;
    const mine = lines.filter((l) => l.assetId === a.id);
    // Stock can be missing or lower than what actually went out (untracked assets, stock edited
    // later), so the fleet size is at least the most units that were out on rent at the same time.
    const units = Math.max(stock.reduce((s, x) => s + x.quantity, 0), peakConcurrent(mine));
    let booked = 0;
    let revenue = 0;
    const trend = new Array(TREND_BUCKETS).fill(0);
    for (const l of mine) {
      const lineDays = Math.max(1, diffInDays(l.rentTo, l.rentFrom));
      const ov = overlapDays(l.rentFrom, l.rentTo, pStart, pEnd);
      booked += ov * l.qty;
      revenue += Math.round(l.totalPriceCents * (ov / lineDays));
      for (let b = 0; b < TREND_BUCKETS; b++) {
        const bs = new Date(pStart.getTime() + b * bucketLen * 86_400_000);
        const be = new Date(pStart.getTime() + (b + 1) * bucketLen * 86_400_000);
        trend[b] += overlapDays(l.rentFrom, l.rentTo, bs, be) * l.qty;
      }
    }
    const capacity = units * days;
    const utilisation = capacity > 0 ? Math.min(1, booked / capacity) : 0;
    const rentals = new Set(mine.map((l) => l.rentoutId)).size;
    const lr = lastByAsset.get(a.id);
    return {
      assetId: a.id,
      name: a.name,
      categoryName: a.category?.name ?? null,
      units,
      rentals,
      bookedUnitDays: Math.round(booked * 10) / 10,
      utilisation,
      revenueCents: revenue,
      revenuePerUnitCents: units > 0 ? Math.round(revenue / units) : revenue,
      status: health(utilisation, rentals),
      lastRented: lr ? dayKey(lr) : null,
      trend: trend.map((t) => (units > 0 && bucketLen > 0 ? Math.min(1, t / (units * bucketLen)) : 0)),
    };
  });
  rows.sort((a, b) => b.revenueCents - a.revenueCents || b.utilisation - a.utilisation);

  const totalUnits = rows.reduce((s, r) => s + r.units, 0);
  const totalBooked = rows.reduce((s, r) => s + r.bookedUnitDays, 0);
  return {
    from,
    to,
    days,
    rows,
    totals: { units: totalUnits, revenueCents: rows.reduce((s, r) => s + r.revenueCents, 0), utilisation: totalUnits * days > 0 ? Math.min(1, totalBooked / (totalUnits * days)) : 0 },
  };
}
