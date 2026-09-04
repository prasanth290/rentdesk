import { prisma } from "../lib/prisma.js";
import { addDays, fromCents, todayInKolkata } from "@aeoncare/shared";
import type { BookingStatus, RevenueTrendPointDTO } from "@aeoncare/shared";

function bucketKey(date: Date, view: "day" | "week" | "month"): string {
  if (view === "month") {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  if (view === "week") {
    const dayOfWeek = date.getUTCDay();
    const weekStart = addDays(date, -dayOfWeek);
    return weekStart.toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

export interface RevenueTrendFilters {
  branchId?: number;
  from?: string;
  to?: string;
  view?: "day" | "week" | "month";
  status?: BookingStatus;
}

/** §4.7: Revenue report groups Payment.amount (purpose='payment', minus 'refund') by view granularity. */
export async function getRevenueTrend(filters: RevenueTrendFilters): Promise<{
  points: RevenueTrendPointDTO[];
  totalRevenue: number;
}> {
  const today = todayInKolkata();
  const from = filters.from ? new Date(filters.from) : addDays(today, -30);
  const to = filters.to ? new Date(filters.to) : today;

  const payments = await prisma.payment.findMany({
    where: {
      paymentDate: { gte: from, lte: to },
      paymentPurpose: { in: ["payment", "refund"] },
      rentout: {
        type: "rentout",
        ...(filters.branchId ? { branchId: filters.branchId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
    },
    orderBy: { paymentDate: "asc" },
  });

  const view = filters.view ?? "day";
  const buckets = new Map<string, number>();
  for (const p of payments) {
    const signedCents = p.paymentPurpose === "refund" ? -p.amountCents : p.amountCents;
    const key = bucketKey(p.paymentDate, view);
    buckets.set(key, (buckets.get(key) ?? 0) + signedCents);
  }

  const points = Array.from(buckets.entries())
    .map(([date, amountCents]) => ({ date, amount: fromCents(amountCents) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalRevenueCents = payments.reduce(
    (sum, p) => sum + (p.paymentPurpose === "refund" ? -p.amountCents : p.amountCents),
    0,
  );

  return { points, totalRevenue: fromCents(totalRevenueCents) };
}

/** §4.7: `COUNT(*) GROUP BY status` over the filtered Rentout set. */
export async function getRentoutStatusBreakdown(branchId?: number): Promise<{ status: BookingStatus; count: number }[]> {
  const grouped = await prisma.rentout.groupBy({
    by: ["status"],
    where: { type: "rentout", ...(branchId ? { branchId } : {}) },
    _count: { status: true },
  });
  return grouped.map((g) => ({ status: g.status as BookingStatus, count: g._count.status }));
}

export interface ExpenseReportFilters {
  branchId?: number;
  categoryId?: number;
  userId?: number;
  from?: string;
  to?: string;
}

/** §4.7: `SUM(Expense.amount) GROUP BY category|user` within the duration filter. */
export async function getExpenseReport(filters: ExpenseReportFilters) {
  const expenses = await prisma.expense.findMany({
    where: {
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.userId ? { userId: filters.userId } : {}),
      ...(filters.from || filters.to
        ? {
            expenseDate: {
              ...(filters.from ? { gte: new Date(filters.from) } : {}),
              ...(filters.to ? { lte: new Date(filters.to) } : {}),
            },
          }
        : {}),
    },
    include: { user: true, category: true },
    orderBy: { expenseDate: "asc" },
  });

  const byCategory = new Map<string, number>();
  const byUser = new Map<string, number>();
  let totalCents = 0;
  for (const e of expenses) {
    const categoryName = e.category?.name ?? "Uncategorized";
    byCategory.set(categoryName, (byCategory.get(categoryName) ?? 0) + e.amountCents);
    const userName = e.user?.name ?? "Unassigned";
    byUser.set(userName, (byUser.get(userName) ?? 0) + e.amountCents);
    totalCents += e.amountCents;
  }

  return {
    total: fromCents(totalCents),
    byCategory: Array.from(byCategory.entries()).map(([category, amountCents]) => ({ category, amount: fromCents(amountCents) })),
    byUser: Array.from(byUser.entries()).map(([user, amountCents]) => ({ user, amount: fromCents(amountCents) })),
  };
}

/** §4.7: Credit report plots Payment inflow vs Expense outflow per user to derive a running balance. */
export async function getCreditReport(userId?: number) {
  const [payments, expenses] = await Promise.all([
    prisma.payment.findMany({
      where: { paymentPurpose: { in: ["payment", "refund"] } },
      include: { rentout: { include: { createdBy: true } } },
    }),
    prisma.expense.findMany({ where: userId ? { userId } : {}, include: { user: true } }),
  ]);

  const credit = new Map<string, number>();
  for (const p of payments) {
    const userName = p.rentout.createdBy?.name ?? "Unassigned";
    if (userId && p.rentout.createdBy?.id !== userId) continue;
    const signedCents = p.paymentPurpose === "refund" ? -p.amountCents : p.amountCents;
    credit.set(userName, (credit.get(userName) ?? 0) + signedCents);
  }

  const expenseByUser = new Map<string, number>();
  for (const e of expenses) {
    const userName = e.user?.name ?? "Unassigned";
    expenseByUser.set(userName, (expenseByUser.get(userName) ?? 0) + e.amountCents);
  }

  const names = new Set([...credit.keys(), ...expenseByUser.keys()]);
  return Array.from(names).map((user) => {
    const creditCents = credit.get(user) ?? 0;
    const expenseCents = expenseByUser.get(user) ?? 0;
    return {
      user,
      credit: fromCents(creditCents),
      expense: fromCents(expenseCents),
      balance: fromCents(creditCents - expenseCents),
    };
  });
}
