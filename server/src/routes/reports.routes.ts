import { Router } from "express";
import { z } from "zod";
import { BOOKING_STATUSES, RENT_REPORT_GROUPS } from "@aeoncare/shared";
import { revenueTrend, rentoutStatusBreakdown, expenseReport, creditReport } from "../controllers/reports.controller.js";
import { getAssetPerformance, getProfitLoss, getRentReport } from "../services/reportsV2.service.js";

const router = Router();

router.get("/revenue", revenueTrend);
router.get("/rentouts-by-status", rentoutStatusBreakdown);
router.get("/expenses", expenseReport);
router.get("/credit", creditReport);

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const id = z.coerce.number().int().positive().optional();

const rentQuery = z.object({
  from: ymd,
  to: ymd,
  groupBy: z.enum(RENT_REPORT_GROUPS).default("order"),
  branchId: id,
  customerId: id,
  assignedToId: id,
  status: z.union([z.enum(BOOKING_STATUSES), z.array(z.enum(BOOKING_STATUSES))]).optional(),
  includeCancelled: z.enum(["true", "false"]).optional(),
});

router.get("/rent", async (req, res, next) => {
  try {
    const q = rentQuery.parse(req.query);
    res.json(
      await getRentReport({
        ...q,
        status: q.status === undefined ? undefined : ([] as (typeof BOOKING_STATUSES)[number][]).concat(q.status),
        includeCancelled: q.includeCancelled === "true",
      }),
    );
  } catch (err) {
    next(err);
  }
});

const pnlQuery = z.object({
  from: ymd,
  to: ymd,
  basis: z.enum(["received", "billed"]).default("received"),
  branchId: id,
  months: z.coerce.number().int().min(1).max(24).default(6),
});

router.get("/profit-loss", async (req, res, next) => {
  try {
    const q = pnlQuery.parse(req.query);
    res.json(await getProfitLoss(q.from, q.to, q.basis, q.branchId, q.months));
  } catch (err) {
    next(err);
  }
});

const assetQuery = z.object({ from: ymd, to: ymd, branchId: id });

router.get("/asset-performance", async (req, res, next) => {
  try {
    const q = assetQuery.parse(req.query);
    res.json(await getAssetPerformance(q.from, q.to, q.branchId));
  } catch (err) {
    next(err);
  }
});

export default router;
