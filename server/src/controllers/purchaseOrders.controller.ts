import type { Request, Response, NextFunction } from "express";
import {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrder,
  recordPurchaseOrderPayment,
} from "../services/purchaseOrders.service.js";
import {
  purchaseOrderInputSchema,
  purchaseOrderPaymentInputSchema,
  purchaseOrderQuerySchema,
  purchaseOrderUpdateSchema,
} from "../schemas/inventory.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = purchaseOrderQuerySchema.parse(req.query);
    res.json(await listPurchaseOrders(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getPurchaseOrder(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = purchaseOrderInputSchema.parse(req.body);
    res.status(201).json(await createPurchaseOrder(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = purchaseOrderUpdateSchema.parse(req.body);
    res.json(await updatePurchaseOrder(req.params.id, input));
  } catch (err) {
    next(err);
  }
}

export async function pay(req: Request, res: Response, next: NextFunction) {
  try {
    const input = purchaseOrderPaymentInputSchema.parse(req.body);
    res.status(201).json(await recordPurchaseOrderPayment(req.params.id, input));
  } catch (err) {
    next(err);
  }
}
