import "./env.js";
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app } from "./app.js";
import { printSetupLinks } from "./routes/auth.routes.js";
import { runScheduledJobs } from "./services/jobs.service.js";

/**
 * Long-running server: your computer, or an AWS server / container.
 * (On Vercel the app is served by src/vercel.ts instead, and Vercel Cron runs the jobs.)
 */
const PORT = Number(process.env.PORT ?? 4000);

// In a production build, this one server also serves the screens (client/dist), so a single
// process is all an AWS server or container needs. In development Vite serves them instead.
const CLIENT_DIST = process.env.CLIENT_DIST || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
if (process.env.NODE_ENV === "production" && existsSync(path.join(CLIENT_DIST, "index.html"))) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: "1h", setHeaders: (res, f) => f.includes(`${path.sep}assets${path.sep}`) && res.setHeader("Cache-Control", "public, max-age=31536000, immutable") }));
  app.get(/^(?!\/(api|files)(\/|$)).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST, "index.html")));
}

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});

// Scheduled jobs: once at start-up, then every 15 minutes, in this process.
// Set DISABLE_SCHEDULER=1 when an outside scheduler calls POST /api/cron/run instead.
if (process.env.DISABLE_SCHEDULER !== "1") {
  const run = () => void runScheduledJobs().catch((err) => console.error("Scheduled jobs failed:", err));
  run();
  setInterval(run, 15 * 60 * 1000);
}

void printSetupLinks().catch((err) => console.error("Owner setup check failed:", err));
