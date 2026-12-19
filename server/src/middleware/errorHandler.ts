import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/httpError.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    // Lead with the first problem in plain words (e.g. "Password must be at least 8 characters").
    const first = err.issues[0];
    const message = first && !/^(Required|Invalid|Expected)/.test(first.message) ? first.message : "Validation failed";
    res.status(400).json({ error: message, details: err.flatten() });
    return;
  }
  // A reference to a record that doesn't exist (or belongs to another business).
  if (err?.code === "P2003" || err?.code === "P2025") {
    res.status(404).json({ error: "A linked record was not found" });
    return;
  }
  // Upload limits (file too big, too many files).
  if (err?.name === "MulterError") {
    const message = err.code === "LIMIT_FILE_SIZE" ? "That photo is too large (10 MB max)" : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? "Too many photos attached" : "Upload failed";
    res.status(400).json({ error: message });
    return;
  }
  // Our own errors carry messages written for the user, even when they're 5xx (e.g. "payments aren't set up").
  if (err instanceof HttpError) {
    if (err.status >= 500) console.error(`[http ${err.status}] ${err.message}`);
    res.status(err.status).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
    return;
  }
  const status = typeof err?.status === "number" ? err.status : 500;
  if (status >= 500) {
    console.error(err);
    // Never send internal details (queries, file paths) to the browser.
    res.status(status).json({ error: "Something went wrong on our side. Please try again." });
    return;
  }
  res.status(status).json({ error: err?.message ?? "Request failed", ...(typeof err?.code === "string" && !err.code.startsWith("P") ? { code: err.code } : {}) });
};
