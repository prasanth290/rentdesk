import { Router } from "express";
import { list, readOne, readAll } from "../controllers/notifications.controller.js";

const router = Router();

router.get("/", list);
router.post("/read-all", readAll);
router.patch("/:id/read", readOne);

export default router;
