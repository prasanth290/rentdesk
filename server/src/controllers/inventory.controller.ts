import type { Request, Response, NextFunction } from "express";
import { getStockOverview, getInventorySummary, getSerialNumbers } from "../services/inventory.service.js";
import { inventorySummaryQuerySchema, serialNumberQuerySchema, stockOverviewQuerySchema } from "../schemas/inventory.schema.js";

export async function stock(req: Request, res: Response, next: NextFunction) {
  try {
    const query = stockOverviewQuerySchema.parse(req.query);
    res.json(await getStockOverview(query));
  } catch (err) {
    next(err);
  }
}

export async function summary(req: Request, res: Response, next: NextFunction) {
  try {
    const query = inventorySummaryQuerySchema.parse(req.query);
    res.json(await getInventorySummary(query.branchId));
  } catch (err) {
    next(err);
  }
}

export async function serialNumbers(req: Request, res: Response, next: NextFunction) {
  try {
    const query = serialNumberQuerySchema.parse(req.query);
    res.json(await getSerialNumbers(query));
  } catch (err) {
    next(err);
  }
}
