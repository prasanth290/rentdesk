import { Router, type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { currentTenant } from "./tenant.js";
import { HttpError } from "./httpError.js";

/**
 * File storage, kept separate per business.
 *
 * Every file is stored under a key `org-<organizationId>/<folder>/<name>` and linked as
 * `/files/<key>`. Only signed-in members of that organisation can open it. Locally files
 * live in server/uploads/. When S3_BUCKET is set (Vercel, AWS) the same keys go to a private
 * Amazon S3 bucket, and opening a file redirects to a short-lived signed link.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
// server/uploads, whether running from source (server/src/lib) or the bundle (server/dist).
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve(HERE, path.basename(HERE) === "dist" ? ".." : "../..", "uploads");

// ---------------------------------------------------------------------------
// S3 storage (used when S3_BUCKET is set): Amazon S3, or any S3-compatible service such as
// Supabase Storage or Cloudflare R2 (set S3_ENDPOINT). Keys come from S3_ACCESS_KEY_ID /
// S3_SECRET_ACCESS_KEY (Vercel reserves the AWS_* names), else the standard AWS chain
// (AWS_ACCESS_KEY_ID…, or the server's IAM role on AWS).
const S3_BUCKET = process.env.S3_BUCKET || "";
export function s3Config() {
  const endpoint = process.env.S3_ENDPOINT || undefined;
  const id = process.env.S3_ACCESS_KEY_ID;
  const secret = process.env.S3_SECRET_ACCESS_KEY;
  return {
    region: process.env.S3_REGION || process.env.AWS_REGION || "ap-south-1",
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    ...(id && secret ? { credentials: { accessKeyId: id, secretAccessKey: secret } } : {}),
  };
}
let s3: S3Client | null = null;
const s3Client = () => (s3 ??= new S3Client(s3Config()));
export const storageDriver = S3_BUCKET ? "s3" : "local";
/** How long a signed link to open a file stays valid. */
const LINK_SECONDS = 5 * 60;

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

/**
 * The file extension comes from the (already allowed) type, never from the uploaded name: a file
 * called "x.html" sent as an image must not be served back as a web page.
 */
const EXT_BY_TYPE: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "text/plain": ".txt",
};
function safeExt(_name: string, mimetype: string): string {
  return EXT_BY_TYPE[mimetype] ?? ".bin";
}

/** Save an uploaded file for the current business and return the link to store in the database. */
export async function storeFile(file: Express.Multer.File, folder: Folder): Promise<string> {
  const org = currentTenant().organizationId;
  const key = `org-${org}/${folder}/${Date.now()}-${randomBytes(6).toString("hex")}${safeExt(file.originalname, file.mimetype)}`;
  if (S3_BUCKET) {
    await s3Client().send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: key, Body: file.buffer, ContentType: file.mimetype }));
  } else {
    const target = path.join(UPLOAD_DIR, ...key.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.buffer);
  }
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
    if (S3_BUCKET) {
      // The bucket stays private: hand the browser a link that works for a few minutes only.
      const url = await getSignedUrl(s3Client(), new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }), { expiresIn: LINK_SECONDS });
      res.setHeader("Cache-Control", `private, max-age=${LINK_SECONDS - 60}`);
      return res.redirect(302, url);
    }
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
