import { Router } from "express";
import { summary, fleetHealth } from "../controllers/dashboard.controller.js";

const router = Router();

router.get("/summary", summary);
router.get("/fleet-health", fleetHealth);

export default router;
