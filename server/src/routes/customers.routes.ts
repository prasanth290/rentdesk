import { Router } from "express";
import { uploader } from "../lib/storage.js";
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

const imageUpload = uploader({ kind: "image" });
const docUpload = uploader({ kind: "document", maxMB: 15 });

const router = Router();

router.get("/", list);
router.post("/", create);
router.get("/:id", get);
router.patch("/:id", update);
router.delete("/:id", remove);
router.post("/:id/image", imageUpload.single("image"), uploadImage);
router.post("/:id/signature", imageUpload.single("signature"), uploadSignature);
router.post("/:id/documents", docUpload.single("document"), uploadDocument);
router.delete("/:id/documents/:documentId", deleteDocument);

export default router;
