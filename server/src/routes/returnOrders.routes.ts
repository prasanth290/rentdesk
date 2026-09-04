import { Router } from "express";
import { list, get, create, update } from "../controllers/returnOrders.controller.js";

const router = Router();

router.get("/", list);
router.post("/", create);
router.get("/:id", get);
router.patch("/:id", update);

export default router;
