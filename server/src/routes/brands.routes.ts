import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const brands = await prisma.brand.findMany({ orderBy: { name: "asc" } });
    res.json(brands);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    if (!name) return res.status(400).json({ error: "Name is required" });
    const existing = await prisma.brand.findFirst({ where: { name } });
    res.status(existing ? 200 : 201).json(existing ?? (await prisma.brand.create({ data: { name } })));
  } catch (err) {
    next(err);
  }
});

export default router;
