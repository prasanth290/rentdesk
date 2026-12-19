import type { Request, Response, NextFunction } from "express";
import { storeFile } from "../lib/storage.js";
import { listExpenses, getExpense, createExpense, updateExpense, deleteExpense, addExpenseBill } from "../services/expenses.service.js";
import { expenseInputSchema, expenseQuerySchema, expenseUpdateSchema } from "../schemas/expense.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = expenseQuerySchema.parse(req.query);
    res.json(await listExpenses(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getExpense(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = expenseInputSchema.parse(req.body);
    res.status(201).json(await createExpense(input));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = expenseUpdateSchema.parse(req.body);
    res.json(await updateExpense(Number(req.params.id), input));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteExpense(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function uploadBill(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    res.status(201).json(await addExpenseBill(Number(req.params.id), await storeFile(file, "expenses"), file.originalname));
  } catch (err) {
    next(err);
  }
}
