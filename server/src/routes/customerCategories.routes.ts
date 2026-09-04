import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    res.json(await prisma.customerCategory.findMany({ orderBy: { name: "asc" } }));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    if (!name) return res.status(400).json({ error: "Name is required" });
    res.status(201).json(await prisma.customerCategory.create({ data: { name } }));
  } catch (err) {
    next(err);
  }
});

export default router;
