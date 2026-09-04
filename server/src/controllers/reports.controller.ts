import type { Request, Response, NextFunction } from "express";
import {
  getRevenueTrend,
  getRentoutStatusBreakdown,
  getExpenseReport,
  getCreditReport,
} from "../services/reports.service.js";

function branchIdOf(req: Request): number | undefined {
  const raw = req.query.branchId;
  return raw ? Number(raw) : undefined;
}

export async function revenueTrend(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to, view, status } = req.query;
    res.json(
      await getRevenueTrend({
        branchId: branchIdOf(req),
        from: typeof from === "string" ? from : undefined,
        to: typeof to === "string" ? to : undefined,
        view: view === "week" || view === "month" ? view : "day",
        status: typeof status === "string" ? (status as any) : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
}

export async function rentoutStatusBreakdown(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getRentoutStatusBreakdown(branchIdOf(req)));
  } catch (err) {
    next(err);
  }
}

export async function expenseReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { categoryId, userId, from, to } = req.query;
    res.json(
      await getExpenseReport({
        branchId: branchIdOf(req),
        categoryId: categoryId ? Number(categoryId) : undefined,
        userId: userId ? Number(userId) : undefined,
        from: typeof from === "string" ? from : undefined,
        to: typeof to === "string" ? to : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
}

export async function creditReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { userId } = req.query;
    res.json(await getCreditReport(userId ? Number(userId) : undefined));
  } catch (err) {
    next(err);
  }
}
