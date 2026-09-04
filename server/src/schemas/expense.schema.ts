import { z } from "zod";
import { EXPENSE_TYPES } from "@aeoncare/shared";

export const expenseInputSchema = z.object({
  title: z.string().min(1),
  expenseDate: z.string(),
  expenseType: z.enum(EXPENSE_TYPES).optional(),
  categoryId: z.coerce.number().int().nullable().optional(),
  userId: z.coerce.number().int().nullable().optional(),
  amountCents: z.coerce.number().int().positive(),
  notes: z.string().nullable().optional(),
  rentoutId: z.string().nullable().optional(),
});

export const expenseUpdateSchema = expenseInputSchema.partial();

export const expenseQuerySchema = z.object({
  expenseType: z.enum(EXPENSE_TYPES).optional(),
  categoryId: z.coerce.number().int().optional(),
  userId: z.coerce.number().int().optional(),
  rentoutId: z.string().optional(),
  q: z.string().optional(),
});
