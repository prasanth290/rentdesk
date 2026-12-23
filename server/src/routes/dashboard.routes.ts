import { Router } from "express";
import { summary, fleetHealth } from "../controllers/dashboard.controller.js";
import { overview, rentRevenue, rentoutBreakdown, transfers, expenses, today } from "../controllers/dashboardV2.controller.js";

const router = Router();

router.get("/summary", summary);
router.get("/fleet-health", fleetHealth);

router.get("/overview", overview);
router.get("/today", today);
router.get("/rent-revenue", rentRevenue);
router.get("/rentout-breakdown", rentoutBreakdown);
router.get("/transfers", transfers);
router.get("/expenses", expenses);

export default router;
