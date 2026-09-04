import type { Request, Response, NextFunction } from "express";
import {
  listPayments,
  recordPayment,
  recordRefund,
  confirmCancellation,
  undoRefund,
} from "../services/payments.service.js";
import { paymentInputSchema, refundInputSchema, paymentQuerySchema } from "../schemas/payment.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = paymentQuerySchema.parse(req.query);
    res.json(await listPayments(query));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = paymentInputSchema.parse(req.body);
    res.status(201).json(await recordPayment(req.params.id, input.purpose, input));
  } catch (err) {
    next(err);
  }
}

export async function refund(req: Request, res: Response, next: NextFunction) {
  try {
    const input = refundInputSchema.parse(req.body);
    res.status(201).json(await recordRefund(req.params.id, input.isDepositRefund, input));
  } catch (err) {
    next(err);
  }
}

export async function confirmCancel(req: Request, res: Response, next: NextFunction) {
  try {
    await confirmCancellation(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function undo(req: Request, res: Response, next: NextFunction) {
  try {
    await undoRefund(Number(req.params.paymentId));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
