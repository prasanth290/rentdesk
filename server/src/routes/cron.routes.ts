import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { runScheduledJobs } from "../services/jobs.service.js";

/**
 * /api/cron/run — runs the scheduled jobs when an outside scheduler calls it
 * (Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically; on AWS, EventBridge can do the same).
 */
export const cronRouter = Router();

function authorised(header: string | undefined) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

cronRouter.all("/run", async (req, res, next) => {
  try {
    if (!authorised(req.get("authorization"))) return res.status(404).json({ error: "Not found" });
    const result = await runScheduledJobs();
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});
