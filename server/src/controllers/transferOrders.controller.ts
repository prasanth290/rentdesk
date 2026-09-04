import type { Request, Response, NextFunction } from "express";
import { listTransferOrders, getTransferOrder, createTransferOrder, updateTransferOrder } from "../services/transferOrders.service.js";
import { transferOrderInputSchema, transferOrderQuerySchema, transferOrderUpdateSchema } from "../schemas/inventory.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = transferOrderQuerySchema.parse(req.query);
    res.json(await listTransferOrders(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getTransferOrder(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = transferOrderInputSchema.parse(req.body);
    res.status(201).json(await createTransferOrder(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = transferOrderUpdateSchema.parse(req.body);
    res.json(await updateTransferOrder(req.params.id, input));
  } catch (err) {
    next(err);
  }
}
