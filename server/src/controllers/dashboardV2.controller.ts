import type { Request, Response, NextFunction, RequestHandler } from "express";
import { REVENUE_PERIODS, RENTOUT_GROUP_BY } from "@aeoncare/shared";
import type { RevenuePeriod, RentoutGroupBy } from "@aeoncare/shared";
import {
  getExpenseSummary,
  getOverview,
  getRentoutBreakdown,
  getRentRevenue,
  getToday,
  getTransferReport,
  type DateRange,
} from "../services/dashboardV2.service.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function str(req: Request, key: string): string | undefined {
  const v = req.query[key];
  return typeof v === "string" && v !== "" ? v : undefined;
}
function num(req: Request, key: string): number | undefined {
  const v = str(req, key);
  return v && Number.isFinite(Number(v)) ? Number(v) : undefined;
}
function range(req: Request): DateRange {
  const from = str(req, "from");
  const to = str(req, "to");
  return { from: from && DAY.test(from) ? from : undefined, to: to && DAY.test(to) ? to : undefined };
}

const handle =
  (fn: (req: Request) => Promise<unknown>): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await fn(req));
    } catch (err) {
      next(err);
    }
  };

export const overview = handle((req) => {
  const p = str(req, "revenuePeriod");
  const period: RevenuePeriod = (REVENUE_PERIODS as readonly string[]).includes(p ?? "") ? (p as RevenuePeriod) : "month";
  return getOverview(num(req, "branchId"), period);
});

export const rentRevenue = handle((req) => getRentRevenue({ ...range(req), branchId: num(req, "branchId"), status: str(req, "status") }));

export const rentoutBreakdown = handle((req) => {
  const g = str(req, "groupBy");
  const groupBy: RentoutGroupBy = (RENTOUT_GROUP_BY as readonly string[]).includes(g ?? "") ? (g as RentoutGroupBy) : "status";
  return getRentoutBreakdown({ ...range(req), branchId: num(req, "branchId"), customerId: num(req, "customerId"), groupBy });
});

export const transfers = handle((req) => getTransferReport({ ...range(req), branchId: num(req, "branchId") }));

export const expenses = handle((req) => {
  const ids = (str(req, "categoryIds") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  return getExpenseSummary({ ...range(req), categoryIds: ids });
});

export const today = handle((req) => getToday(num(req, "branchId")));
