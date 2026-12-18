import { Router } from "express";
import { list, getOne, undo, update, remove } from "../controllers/payments.controller.js";

const router = Router();

router.get("/", list);
router.get("/:paymentId", getOne);
router.post("/:paymentId/undo", undo);
router.patch("/:paymentId", update);
router.delete("/:paymentId", remove);

export default router;
