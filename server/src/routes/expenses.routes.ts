import { Router } from "express";
import { uploader } from "../lib/storage.js";
import { list, get, create, update, remove, uploadBill } from "../controllers/expenses.controller.js";

const upload = uploader({ kind: "document", maxMB: 10 });

const router = Router();

router.get("/", list);
router.post("/", create);
router.get("/:id", get);
router.patch("/:id", update);
router.delete("/:id", remove);
router.post("/:id/bills", upload.single("bill"), uploadBill);

export default router;
