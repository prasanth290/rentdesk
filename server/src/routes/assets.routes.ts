import { Router } from "express";
import { uploader } from "../lib/storage.js";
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

const upload = uploader({ kind: "image", maxMB: 10 });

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
