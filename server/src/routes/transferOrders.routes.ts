import { Router } from "express";
import { list, get, create, update } from "../controllers/transferOrders.controller.js";

const router = Router();

router.get("/", list);
router.post("/", create);
router.get("/:id", get);
router.patch("/:id", update);

export default router;
