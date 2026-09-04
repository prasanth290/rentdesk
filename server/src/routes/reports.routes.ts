import { Router } from "express";
import { revenueTrend, rentoutStatusBreakdown, expenseReport, creditReport } from "../controllers/reports.controller.js";

const router = Router();

router.get("/revenue", revenueTrend);
router.get("/rentouts-by-status", rentoutStatusBreakdown);
router.get("/expenses", expenseReport);
router.get("/credit", creditReport);

export default router;
