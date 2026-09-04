import type { Request, Response, NextFunction } from "express";
import {
  listAdjustmentOrders,
  getAdjustmentOrder,
  createAdjustmentOrder,
  updateAdjustmentOrder,
  deleteAdjustmentOrder,
} from "../services/adjustmentOrders.service.js";
import { adjustmentOrderInputSchema, adjustmentOrderQuerySchema, adjustmentOrderUpdateSchema } from "../schemas/inventory.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = adjustmentOrderQuerySchema.parse(req.query);
    res.json(await listAdjustmentOrders(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getAdjustmentOrder(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = adjustmentOrderInputSchema.parse(req.body);
    res.status(201).json(await createAdjustmentOrder(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = adjustmentOrderUpdateSchema.parse(req.body);
    res.json(await updateAdjustmentOrder(req.params.id, input));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteAdjustmentOrder(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
