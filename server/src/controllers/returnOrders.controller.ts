import type { Request, Response, NextFunction } from "express";
import { listReturnOrders, getReturnOrder, createReturnOrder, updateReturnOrder } from "../services/returnOrders.service.js";
import { returnOrderInputSchema, returnOrderQuerySchema, returnOrderUpdateSchema } from "../schemas/inventory.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = returnOrderQuerySchema.parse(req.query);
    res.json(await listReturnOrders(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getReturnOrder(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = returnOrderInputSchema.parse(req.body);
    res.status(201).json(await createReturnOrder(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = returnOrderUpdateSchema.parse(req.body);
    res.json(await updateReturnOrder(req.params.id, input));
  } catch (err) {
    next(err);
  }
}
