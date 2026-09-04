import type { Request, Response, NextFunction } from "express";
import { listSuppliers, createSupplier, updateSupplier, deleteSupplier } from "../services/suppliers.service.js";
import { supplierInputSchema } from "../schemas/inventory.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await listSuppliers(typeof req.query.q === "string" ? req.query.q : undefined));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = supplierInputSchema.parse(req.body);
    res.status(201).json(await createSupplier(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = supplierInputSchema.partial().parse(req.body);
    res.json(await updateSupplier(Number(req.params.id), input));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteSupplier(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
