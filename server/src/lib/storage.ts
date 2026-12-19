import { Router, type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { currentTenant } from "./tenant.js";
import { HttpError } from "./httpError.js";

/**
 * File storage, kept separate per business.
 *
 * Every file is stored under a key `org-<organizationId>/<folder>/<name>` and linked as
 * `/files/<key>`. Only signed-in members of that organisation can open it. Locally files
 * live in server/uploads/; in production the same keys go to Amazon S3 (see 7c).
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, "..", "..", "uploads");

export type Folder = "assets" | "customers" | "documents" | "signatures" | "deliveries" | "expenses" | "branding";

const IMAGE_TYPES = /^image\/(png|jpe?g|webp|gif|heic|heif)$/;
const DOC_TYPES = /^(application\/pdf|image\/(png|jpe?g|webp|gif|heic|heif)|application\/(msword|vnd\.openxmlformats-officedocument\.[a-z.]+|vnd\.ms-excel)|text\/plain)$/;

/** Multer kept in memory; `storeFile` decides where the bytes go. */
export function uploader(opts: { kind: "image" | "document"; maxMB?: number; maxFiles?: number }) {
  const allowed = opts.kind === "image" ? IMAGE_TYPES : DOC_TYPES;
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: (opts.maxMB ?? 10) * 1024 * 1024, files: opts.maxFiles ?? 1 },
    fileFilter: (_req, file, cb) => {
      if (allowed.test(file.mimetype)) cb(null, true);
      else cb(new HttpError(400, opts.kind === "image" ? "Only photos can be attached" : "That file type isn't supported (use PDF, image, Word, Excel or text)"));
    },
  });
}

function safeExt(name: string, mimetype: string): string {
  const ext = path.extname(name).toLowerCase();
  if (/^\.[a-z0-9]{1,5}$/.test(ext)) return ext;
  if (mimetype === "image/png") return ".png";
  if (mimetype === "application/pdf") return ".pdf";
  return ".jpg";
}

/** Save an uploaded file for the current business and return the link to store in the database. */
export async function storeFile(file: Express.Multer.File, folder: Folder): Promise<string> {
  const org = currentTenant().organizationId;
  const key = `org-${org}/${folder}/${Date.now()}-${randomBytes(6).toString("hex")}${safeExt(file.originalname, file.mimetype)}`;
  const target = path.join(UPLOAD_DIR, ...key.split("/"));
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, file.buffer);
  return `/files/${key}`;
}

const KEY_RE = /^org-(\d+)\/[a-z]+\/[A-Za-z0-9._-]+$/;

/** GET /files/org-<id>/... — only for members of that business. Mount after requireAuth. */
export const filesRouter = Router();
filesRouter.get(/^\/(.+)$/, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const key = decodeURIComponent((req.params as Record<string, string>)[0] ?? "");
    const m = KEY_RE.exec(key);
    if (!m || Number(m[1]) !== req.auth?.organizationId) return res.status(404).json({ error: "File not found" });
    const target = path.join(UPLOAD_DIR, ...key.split("/"));
    try {
      await access(target);
    } catch {
      return res.status(404).json({ error: "File not found" });
    }
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(target);
  } catch (err) {
    next(err);
  }
});
