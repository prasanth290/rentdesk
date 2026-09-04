import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  list,
  listBookings,
  get,
  create,
  update,
  remove,
  addItem,
  updateItem,
  removeItem,
  pricing,
  updatePricing,
  createRent,
  createQuotation,
  convert,
  listExpenses,
  addExpense,
  listRentoutDocuments,
  uploadDocument,
  removeDocument,
} from "../controllers/rentouts.controller.js";
import { create as createPayment, refund, confirmCancel } from "../controllers/payments.controller.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, "..", "..", "uploads"),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    },
  }),
});

const router = Router();

router.get("/", list);
router.get("/bookings", listBookings);
router.get("/:id", get);
router.post("/", create);
router.patch("/:id", update);
router.delete("/:id", remove);

router.post("/:id/line-items", addItem);
router.patch("/:id/line-items/:lineId", updateItem);
router.delete("/:id/line-items/:lineId", removeItem);

router.get("/:id/pricing", pricing);
router.patch("/:id/pricing", updatePricing);

router.post("/:id/create-rent", createRent);
router.post("/:id/create-quotation", createQuotation);
router.post("/:id/convert", convert);

router.post("/:id/payments", createPayment);
router.post("/:id/payments/refund", refund);
router.post("/:id/confirm-cancel", confirmCancel);

router.get("/:id/expenses", listExpenses);
router.post("/:id/expenses", addExpense);

router.get("/:id/documents", listRentoutDocuments);
router.post("/:id/documents", upload.single("file"), uploadDocument);
router.delete("/:id/documents/:docId", removeDocument);

export default router;
