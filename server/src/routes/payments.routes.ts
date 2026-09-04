import { Router } from "express";
import { list, undo } from "../controllers/payments.controller.js";

const router = Router();

router.get("/", list);
router.post("/:paymentId/undo", undo);

export default router;
