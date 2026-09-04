import type { Request, Response, NextFunction } from "express";
import { getDashboardSummary } from "../services/dashboard.service.js";
import { getFleetHealth } from "../services/fleetHealth.service.js";

function branchIdOf(req: Request): number | undefined {
  const raw = req.query.branchId;
  return raw ? Number(raw) : undefined;
}

export async function summary(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getDashboardSummary(branchIdOf(req)));
  } catch (err) {
    next(err);
  }
}

export async function fleetHealth(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getFleetHealth(branchIdOf(req)));
  } catch (err) {
    next(err);
  }
}
