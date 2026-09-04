import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  list,
  get,
  create,
  update,
  remove,
  uploadImage,
  uploadSignature,
  uploadDocument,
  deleteDocument,
} from "../controllers/customers.controller.js";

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
router.post("/", create);
router.get("/:id", get);
router.patch("/:id", update);
router.delete("/:id", remove);
router.post("/:id/image", upload.single("image"), uploadImage);
router.post("/:id/signature", upload.single("signature"), uploadSignature);
router.post("/:id/documents", upload.single("document"), uploadDocument);
router.delete("/:id/documents/:documentId", deleteDocument);

export default router;
