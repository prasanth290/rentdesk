import { Router } from "express";
import { list, get, create, update, pay } from "../controllers/purchaseOrders.controller.js";

const router = Router();

router.get("/", list);
router.post("/", create);
router.get("/:id", get);
router.patch("/:id", update);
router.post("/:id/payments", pay);

export default router;
