/**
 * One-off: copy every file in server/uploads/ to the S3 bucket under the same key, so links
 * already saved in the database (/files/org-<id>/...) keep working once S3_BUCKET is set.
 * Nothing is deleted locally. Files already in the bucket are skipped.
 *
 *   npx tsx scripts/copy-uploads-to-s3.ts            # dry run: lists what would be copied
 *   npx tsx scripts/copy-uploads-to-s3.ts --copy     # copies
 */
import "../src/env.js";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { UPLOAD_DIR } from "../src/lib/storage.js";

const bucket = process.env.S3_BUCKET;
if (!bucket) throw new Error("Set S3_BUCKET (and AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY) in server/.env first");
const s3 = new S3Client({ region: process.env.S3_REGION || process.env.AWS_REGION || "ap-south-1" });
const copy = process.argv.includes("--copy");
const TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".pdf": "application/pdf", ".txt": "text/plain" };

async function* walk(dir: string): AsyncGenerator<string> {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name !== ".gitkeep") yield p;
  }
}

let copied = 0, skipped = 0, ignored = 0;
for await (const file of walk(UPLOAD_DIR)) {
  const key = path.relative(UPLOAD_DIR, file).split(path.sep).join("/");
  if (!/^org-\d+\//.test(key)) { ignored++; continue; } // only per-business files are linked
  const exists = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key })).then(() => true, () => false);
  if (exists) { skipped++; continue; }
  if (copy) await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: await readFile(file), ContentType: TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream" }));
  console.log(`${copy ? "copied" : "would copy"} ${key}`);
  copied++;
}
console.log(`\n${copy ? "Copied" : "Would copy"} ${copied}, already there ${skipped}, not linked ${ignored}.${copy ? "" : " Run with --copy to do it."}`);
