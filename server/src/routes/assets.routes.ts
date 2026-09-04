import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  listAssets,
  listAvailable,
  getAsset,
  createAsset,
  updateAsset,
  deleteAsset,
  uploadImage,
  deleteImage,
} from "../controllers/assets.controller.js";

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

router.get("/", listAssets);
router.get("/available", listAvailable);
router.get("/:id", getAsset);
router.post("/", createAsset);
router.put("/:id", updateAsset);
router.delete("/:id", deleteAsset);
router.post("/:id/images", upload.single("image"), uploadImage);
router.delete("/:id/images/:imageId", deleteImage);

export default router;
