import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { PAYMENT_MODES } from "@aeoncare/shared";
import { assignDriver, completeHandover, getJob, listAssignees, listJobs } from "../services/driver.service.js";
import { HttpError } from "../lib/httpError.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Signature and door photos. Images only, phone-camera sized. */
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, "..", "..", "uploads"),
    filename: (_req, file, cb) => {
      const ext = (path.extname(file.originalname) || ".jpg").toLowerCase();
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 7 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new HttpError(400, "Only photos can be attached"));
  },
});

const listQuery = z.object({
  date: z.string().optional(),
  scope: z.enum(["mine", "all", "unassigned"]).optional(),
  branchId: z.coerce.number().int().positive().optional(),
});

const handoverBody = z.object({
  result: z.enum(["Delivered", "Partially delivered", "Completed"]),
  receivedBy: z.string().max(120).optional(),
  note: z.string().max(1000).optional(),
  collectCents: z.coerce.number().int().min(0).max(1_000_000_000).optional(),
  collectPurpose: z.enum(["payment", "deposit"]).optional(),
  collectMode: z.enum(PAYMENT_MODES).optional(),
});

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

function handover(kind: "delivery" | "pickup") {
  return wrap(async (req, res) => {
    const body = handoverBody.parse(req.body);
    const files = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const signature = files.signature?.[0];
    const photos = files.photos ?? [];
    const job = await completeHandover(req.params.id, {
      kind,
      ...body,
      collectMode: body.collectMode || undefined,
      signatureUrl: signature ? `/uploads/${signature.filename}` : null,
      photoUrls: photos.map((f) => `/uploads/${f.filename}`),
    });
    res.status(201).json(job);
  });
}

const fields = upload.fields([
  { name: "signature", maxCount: 1 },
  { name: "photos", maxCount: 6 },
]);

const router = Router();

router.get("/jobs", wrap(async (req, res) => res.json(await listJobs(listQuery.parse(req.query)))));
router.get("/assignees", wrap(async (_req, res) => res.json(await listAssignees())));
router.get("/jobs/:id", wrap(async (req, res) => res.json(await getJob(req.params.id))));
router.post("/jobs/:id/deliver", fields, handover("delivery"));
router.post("/jobs/:id/pickup", fields, handover("pickup"));
router.patch(
  "/jobs/:id/driver",
  wrap(async (req, res) => {
    const { driverId } = z.object({ driverId: z.number().int().positive().nullable() }).parse(req.body);
    res.json(await assignDriver(req.params.id, driverId));
  }),
);

export default router;
