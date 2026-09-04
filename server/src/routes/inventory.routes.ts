import { Router } from "express";
import { stock, summary, serialNumbers } from "../controllers/inventory.controller.js";

const router = Router();

router.get("/stock", stock);
router.get("/summary", summary);
router.get("/serial-numbers", serialNumbers);

export default router;
