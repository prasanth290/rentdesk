import type { Request, Response, NextFunction } from "express";
import { storeFile } from "../lib/storage.js";
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  addCustomerDocument,
  deleteCustomerDocument,
} from "../services/customers.service.js";
import { customerInputSchema, customerQuerySchema, customerUpdateSchema } from "../schemas/customer.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = customerQuerySchema.parse(req.query);
    res.json(await listCustomers(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getCustomer(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = customerInputSchema.parse(req.body);
    res.status(201).json(await createCustomer(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = customerUpdateSchema.parse(req.body);
    res.json(await updateCustomer(Number(req.params.id), input));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteCustomer(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function uploadImage(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    const url = await storeFile(file, "customers");
    const customer = await updateCustomer(Number(req.params.id), { customerImageUrl: url });
    res.status(201).json(customer);
  } catch (err) {
    next(err);
  }
}

export async function uploadSignature(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    const url = await storeFile(file, "signatures");
    const customer = await updateCustomer(Number(req.params.id), { signatureUrl: url });
    res.status(201).json(customer);
  } catch (err) {
    next(err);
  }
}

export async function uploadDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    const url = await storeFile(file, "documents");
    const label = typeof req.body?.label === "string" ? req.body.label : null;
    res.status(201).json(await addCustomerDocument(Number(req.params.id), url, label));
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await deleteCustomerDocument(Number(req.params.id), Number(req.params.documentId)));
  } catch (err) {
    next(err);
  }
}
