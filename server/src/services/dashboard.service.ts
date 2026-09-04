import { prisma } from "../lib/prisma.js";
import { addDays, fromCents, todayInKolkata } from "@aeoncare/shared";
import type { AttentionStripDTO, DashboardSummaryDTO, KpiTrendDTO } from "@aeoncare/shared";
import { ACTIVE_OUT_STATUSES, ACTIVE_RENTOUT_STATUSES, OPEN_QUOTATION_STATUSES } from "@aeoncare/shared";

function direction(current: number, previous: number): "up" | "flat" | "down" {
  if (current > previous) return "up";
  if (current < previous) return "down";
  return "flat";
}

function trend(current: number, previous: number): KpiTrendDTO {
  return { value: current, previousValue: previous, direction: direction(current, previous) };
}

/** Calendar month boundaries in Asia/Kolkata, as [start, end) UTC-midnight dates. `offsetMonths` counts back from the current month. */
function monthRangeKolkata(offsetMonths: number): [Date, Date] {
  const today = todayInKolkata();
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const start = new Date(Date.UTC(y, m + offsetMonths, 1));
  const end = new Date(Date.UTC(y, m + offsetMonths + 1, 1));
  return [start, end];
}

export async function getAttentionStrip(branchId?: number): Promise<AttentionStripDTO> {
  const today = todayInKolkata();
  const tomorrow = addDays(today, 1);
  const branchWhere = branchId ? { branchId } : {};

  const [dueOutToday, dueBackToday, overdue] = await Promise.all([
    prisma.rentout.count({
      where: {
        ...branchWhere,
        type: "rentout",
        rentFrom: { gte: today, lt: tomorrow },
        status: { notIn: ["Cancelled", "Draft"] },
      },
    }),
    prisma.rentout.count({
      where: {
        ...branchWhere,
        type: "rentout",
        rentTo: { gte: today, lt: tomorrow },
        status: { in: ACTIVE_OUT_STATUSES },
      },
    }),
    prisma.rentout.count({
      where: { ...branchWhere, type: "rentout", status: "Overdue" },
    }),
  ]);

  return { dueOutToday, dueBackToday, overdue };
}

/**
 * KPI trend comparisons use rolling 30-day windows (current vs. prior 30 days) as a proxy
 * for "vs prior equivalent period" for customers/activeRentouts/openQuotations, since no
 * historical snapshot table exists in this version's data model. Revenue MTD uses real
 * calendar-month boundaries, which is the metric name's literal meaning.
 */
export async function getDashboardSummary(branchId?: number): Promise<DashboardSummaryDTO> {
  const today = todayInKolkata();
  const windowStart = addDays(today, -30);
  const prevWindowStart = addDays(today, -60);
  const branchWhere = branchId ? { branchId } : {};

  const [attentionStrip] = await Promise.all([getAttentionStrip(branchId)]);

  const [customersCurrent, customersPrevious] = await Promise.all([
    prisma.rentout.findMany({
      where: { ...branchWhere, rentFrom: { gte: windowStart, lt: today } },
      select: { customerId: true },
      distinct: ["customerId"],
    }),
    prisma.rentout.findMany({
      where: { ...branchWhere, rentFrom: { gte: prevWindowStart, lt: windowStart } },
      select: { customerId: true },
      distinct: ["customerId"],
    }),
  ]);

  const [activeRentoutsCurrent, activeRentoutsPrevious, openQuotationsCurrent, openQuotationsPrevious] =
    await Promise.all([
      prisma.rentout.count({
        where: { ...branchWhere, type: "rentout", status: { in: ACTIVE_RENTOUT_STATUSES }, createdAt: { gte: windowStart } },
      }),
      prisma.rentout.count({
        where: {
          ...branchWhere,
          type: "rentout",
          status: { in: ACTIVE_RENTOUT_STATUSES },
          createdAt: { gte: prevWindowStart, lt: windowStart },
        },
      }),
      prisma.rentout.count({
        where: {
          ...branchWhere,
          type: "quotation",
          status: { in: OPEN_QUOTATION_STATUSES },
          createdAt: { gte: windowStart },
        },
      }),
      prisma.rentout.count({
        where: {
          ...branchWhere,
          type: "quotation",
          status: { in: OPEN_QUOTATION_STATUSES },
          createdAt: { gte: prevWindowStart, lt: windowStart },
        },
      }),
    ]);

  const [thisMonthStart, thisMonthEnd] = monthRangeKolkata(0);
  const [lastMonthStart, lastMonthEnd] = monthRangeKolkata(-1);

  const [revenueThisMonth, revenueLastMonth] = await Promise.all([
    prisma.payment.aggregate({
      where: {
        paymentPurpose: "payment",
        paymentDate: { gte: thisMonthStart, lt: thisMonthEnd },
        rentout: { type: "rentout", ...branchWhere },
      },
      _sum: { amountCents: true },
    }),
    prisma.payment.aggregate({
      where: {
        paymentPurpose: "payment",
        paymentDate: { gte: lastMonthStart, lt: lastMonthEnd },
        rentout: { type: "rentout", ...branchWhere },
      },
      _sum: { amountCents: true },
    }),
  ]);

  return {
    attentionStrip,
    customers: trend(customersCurrent.length, customersPrevious.length),
    activeRentouts: trend(activeRentoutsCurrent, activeRentoutsPrevious),
    openQuotations: trend(openQuotationsCurrent, openQuotationsPrevious),
    revenueMtd: trend(fromCents(revenueThisMonth._sum.amountCents ?? 0), fromCents(revenueLastMonth._sum.amountCents ?? 0)),
  };
}
