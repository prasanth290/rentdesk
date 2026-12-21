import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { PAYMENT_MODES, RETURN_CONDITIONS } from "@aeoncare/shared";
import { storeFile, uploader } from "../lib/storage.js";
import { HttpError } from "../lib/httpError.js";
import { currentTenant } from "../lib/tenant.js";
import { prisma } from "../lib/prisma.js";
import { deliver, listMovements, receive, serialOptions, setLineSerials, undoMovement } from "../services/rentoutFlow.service.js";
import { recordPayment } from "../services/payments.service.js";
import { listEmailLog, logOrderWhatsapp, previewOrderEmail, previewOrderWhatsapp, sendOrderEmail } from "../services/alerts.service.js";
import { EMAIL_EVENTS } from "@aeoncare/shared";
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

const upload = uploader({ kind: "document", maxMB: 15 });
const photos = uploader({ kind: "image", maxMB: 10, maxFiles: 6 });
const receipt = uploader({ kind: "document", maxMB: 10 });

/** Wrap an async handler so errors reach the error middleware. */
const h = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

/** Multipart bodies carry one JSON field, "data", next to the files. */
function jsonField(req: Request): unknown {
  if (typeof req.body?.data !== "string") return req.body;
  try {
    return JSON.parse(req.body.data);
  } catch {
    throw new HttpError(400, "Bad request");
  }
}

function officeOnly() {
  if (currentTenant().role === "driver") throw new HttpError(403, "Drivers record this from the driver app");
}

const isoDay = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/, "Pick a valid date");
const deliverSchema = z.object({
  items: z.array(z.object({ lineItemId: z.number().int(), qty: z.number().int().min(0).max(100000), serials: z.array(z.string().trim().max(80)).max(1000).optional() })).min(1).max(200),
  at: isoDay.nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  driverId: z.number().int().nullable().optional(),
});
const receiveSchema = z.object({
  items: z
    .array(z.object({ lineItemId: z.number().int(), qty: z.number().int().min(0).max(100000), condition: z.enum(RETURN_CONDITIONS), note: z.string().trim().max(500).nullable().optional() }))
    .min(1)
    .max(400),
  at: isoDay.nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
});
const collectSchema = z.object({
  paymentCents: z.number().int().min(0).default(0),
  depositCents: z.number().int().min(0).default(0),
  paymentMode: z.enum(PAYMENT_MODES),
  paymentDate: isoDay,
  paidBy: z.string().trim().max(120).nullable().optional(),
  referenceNumber: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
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

router.get(
  "/:id/movements",
  h(async (req, res) => res.json(await listMovements(req.params.id))),
);
router.post(
  "/:id/deliver",
  photos.array("photos", 6),
  h(async (req, res) => {
    officeOnly();
    const input = deliverSchema.parse(jsonField(req));
    if (input.driverId) {
      const d = await prisma.user.findFirst({ where: { id: input.driverId, active: true } });
      if (!d) throw new HttpError(404, "Delivery person not found");
    }
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const photoUrls = await Promise.all(files.map((f) => storeFile(f, "deliveries")));
    res.status(201).json(await deliver(req.params.id, { ...input, photoUrls }));
  }),
);
router.post(
  "/:id/receive",
  photos.array("photos", 6),
  h(async (req, res) => {
    officeOnly();
    const input = receiveSchema.parse(jsonField(req));
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const photoUrls = await Promise.all(files.map((f) => storeFile(f, "deliveries")));
    res.status(201).json(await receive(req.params.id, { ...input, photoUrls }));
  }),
);
router.post(
  "/:id/movements/:mid/undo",
  h(async (req, res) => {
    officeOnly();
    res.json(await undoMovement(req.params.id, Number(req.params.mid)));
  }),
);
router.get(
  "/:id/line-items/:lineId/serials",
  h(async (req, res) => res.json(await serialOptions(req.params.id, Number(req.params.lineId)))),
);
router.put(
  "/:id/line-items/:lineId/serials",
  h(async (req, res) => {
    const { serials } = z.object({ serials: z.array(z.string().max(80)).max(1000) }).parse(req.body);
    await setLineSerials(req.params.id, Number(req.params.lineId), serials);
    res.json(await serialOptions(req.params.id, Number(req.params.lineId)));
  }),
);

/** Take a rent payment and a deposit together, sharing one mode, date, reference and receipt file. */
router.post(
  "/:id/collect",
  receipt.single("receipt"),
  h(async (req, res) => {
    officeOnly();
    const input = collectSchema.parse(jsonField(req));
    if (!input.paymentCents && !input.depositCents) throw new HttpError(400, "Enter an amount to collect");
    const rentout = await prisma.rentout.findUnique({ where: { id: req.params.id }, select: { id: true, type: true, status: true } });
    if (!rentout) throw new HttpError(404, "Rentout not found");
    if (rentout.type !== "rentout") throw new HttpError(400, "Payments are taken on rentouts, not quotations");
    if (["Cancelled", "Pending Cancel"].includes(rentout.status)) throw new HttpError(409, `This order is "${rentout.status}"`);
    const receiptFileUrl = req.file ? await storeFile(req.file, "documents") : null;
    const base = { paymentDate: input.paymentDate, paymentMode: input.paymentMode, paidBy: input.paidBy ?? null, referenceNumber: input.referenceNumber || null, notes: input.notes || null, receiptFileUrl };
    const made = [];
    if (input.paymentCents) made.push(await recordPayment(rentout.id, "payment", { ...base, amountCents: input.paymentCents }));
    if (input.depositCents) made.push(await recordPayment(rentout.id, "deposit", { ...base, amountCents: input.depositCents }));
    res.status(201).json(made);
  }),
);

/** The order's Email button: preview a template filled in for this order, send it (edited), see what was sent. */
const emailEvent = z.enum(EMAIL_EVENTS);
router.get(
  "/:id/email-preview",
  h(async (req, res) => res.json(await previewOrderEmail(req.params.id, emailEvent.parse(req.query.event)))),
);
router.get(
  "/:id/whatsapp-preview",
  h(async (req, res) => res.json(await previewOrderWhatsapp(req.params.id, emailEvent.parse(req.query.event)))),
);
router.post(
  "/:id/whatsapp",
  h(async (req, res) => {
    const input = z.object({ event: emailEvent, phone: z.string().trim().max(30), text: z.string().trim().min(1).max(3000) }).parse(req.body);
    res.status(201).json(await logOrderWhatsapp(req.params.id, input));
  }),
);
router.get(
  "/:id/emails",
  h(async (req, res) => {
    const exists = await prisma.rentout.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!exists) throw new HttpError(404, "Rentout not found");
    res.json(await listEmailLog(req.params.id));
  }),
);
router.post(
  "/:id/email",
  h(async (req, res) => {
    officeOnly();
    const input = z
      .object({ event: emailEvent, to: z.string().trim().max(200), subject: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(5000) })
      .parse(req.body);
    res.status(201).json(await sendOrderEmail(req.params.id, input));
  }),
);

router.get("/:id/expenses", listExpenses);
router.post("/:id/expenses", addExpense);

router.get("/:id/documents", listRentoutDocuments);
router.post("/:id/documents", upload.single("file"), uploadDocument);
router.delete("/:id/documents/:docId", removeDocument);

export default router;
