import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { nextExpenseNumber } from "./numbering.service.js";
import type { ExpenseDTO, ExpenseType } from "@aeoncare/shared";

const expenseWithRelations = {
  include: { user: true, category: true, bills: { orderBy: { uploadedAt: "desc" as const } } },
} satisfies Prisma.ExpenseDefaultArgs;

type ExpenseWithRelations = Prisma.ExpenseGetPayload<typeof expenseWithRelations>;

function toExpenseDTO(e: ExpenseWithRelations): ExpenseDTO {
  return {
    id: e.id,
    number: e.number,
    title: e.title,
    expenseDate: e.expenseDate.toISOString(),
    expenseType: e.expenseType as ExpenseType,
    categoryId: e.categoryId,
    categoryName: e.category?.name ?? null,
    userId: e.userId,
    userName: e.user?.name ?? null,
    amountCents: e.amountCents,
    notes: e.notes,
    rentoutId: e.rentoutId,
    bills: e.bills.map((b) => ({ id: b.id, url: b.url, filename: b.filename, uploadedAt: b.uploadedAt.toISOString() })),
  };
}

export interface ExpenseListFilters {
  expenseType?: string;
  categoryId?: number;
  userId?: number;
  rentoutId?: string;
  q?: string;
}

export async function listExpenses(filters: ExpenseListFilters): Promise<ExpenseDTO[]> {
  const expenses = await prisma.expense.findMany({
    where: {
      ...(filters.expenseType ? { expenseType: filters.expenseType } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.userId ? { userId: filters.userId } : {}),
      ...(filters.rentoutId ? { rentoutId: filters.rentoutId } : {}),
      ...(filters.q ? { OR: [{ number: { contains: filters.q, mode: "insensitive" } }, { title: { contains: filters.q, mode: "insensitive" } }] } : {}),
    },
    ...expenseWithRelations,
    orderBy: { expenseDate: "desc" },
  });
  return expenses.map(toExpenseDTO);
}

export async function getExpense(id: number): Promise<ExpenseDTO> {
  const expense = await prisma.expense.findUnique({ where: { id }, ...expenseWithRelations });
  if (!expense) throw new HttpError(404, "Expense not found");
  return toExpenseDTO(expense);
}

export interface ExpenseInput {
  title: string;
  expenseDate: string;
  expenseType?: ExpenseType;
  categoryId?: number | null;
  userId?: number | null;
  amountCents: number;
  notes?: string | null;
  rentoutId?: string | null;
}

/** §6 Acceptance Criteria: expenseType='rentout' always carries rentoutId; 'global' never does. */
export async function createExpense(input: ExpenseInput): Promise<ExpenseDTO> {
  const expenseType: ExpenseType = input.expenseType ?? (input.rentoutId ? "rentout" : "global");
  if (expenseType === "rentout" && !input.rentoutId) throw new HttpError(400, "rentoutId is required when expenseType is 'rentout'");
  const rentoutId = expenseType === "rentout" ? input.rentoutId! : null;

  const number = await nextExpenseNumber();
  const expense = await prisma.expense.create({
    data: {
      number,
      title: input.title,
      expenseDate: new Date(input.expenseDate),
      expenseType,
      categoryId: input.categoryId ?? null,
      userId: input.userId ?? null,
      amountCents: input.amountCents,
      notes: input.notes ?? null,
      rentoutId,
    },
    ...expenseWithRelations,
  });
  return toExpenseDTO(expense);
}

export async function updateExpense(id: number, input: Partial<ExpenseInput>): Promise<ExpenseDTO> {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Expense not found");
  await prisma.expense.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.expenseDate !== undefined ? { expenseDate: new Date(input.expenseDate) } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.userId !== undefined ? { userId: input.userId } : {}),
      ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
  });
  return getExpense(id);
}

export async function deleteExpense(id: number): Promise<void> {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Expense not found");
  await prisma.expense.delete({ where: { id } });
}

export async function addExpenseBill(expenseId: number, url: string, filename: string): Promise<ExpenseDTO> {
  const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
  if (!expense) throw new HttpError(404, "Expense not found");
  await prisma.expenseBill.create({ data: { expenseId, url, filename } });
  return getExpense(expenseId);
}

// --- Rentout detail "Expenses" tab (§2.6-adjacent) — thin wrappers over the general API ------

export async function listExpensesForRentout(rentoutId: string): Promise<ExpenseDTO[]> {
  return listExpenses({ rentoutId });
}

export async function createExpenseForRentout(
  rentoutId: string,
  input: { title?: string; expenseDate: string; categoryId?: number | null; userId?: number | null; amountCents: number },
): Promise<ExpenseDTO> {
  return createExpense({
    title: input.title ?? "Rentout expense",
    expenseDate: input.expenseDate,
    expenseType: "rentout",
    categoryId: input.categoryId ?? null,
    userId: input.userId ?? null,
    amountCents: input.amountCents,
    rentoutId,
  });
}
