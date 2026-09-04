import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ExpenseCategoryDTO, ExpenseDTO, ExpenseType } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface ExpenseFilters {
  expenseType?: ExpenseType;
  categoryId?: number;
  userId?: number;
  q?: string;
}

export function useExpenses(filters: ExpenseFilters) {
  return useQuery({
    queryKey: ["expenses", filters],
    queryFn: () => api.get<ExpenseDTO[]>(`/expenses${buildQuery(filters)}`),
  });
}

export function useExpenseCategories() {
  return useQuery({
    queryKey: ["expense-categories"],
    queryFn: () => api.get<ExpenseCategoryDTO[]>("/expense-categories"),
  });
}

export function useCreateExpenseCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.post<ExpenseCategoryDTO>("/expense-categories", { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expense-categories"] }),
  });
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

export function useCreateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ExpenseInput) => api.post<ExpenseDTO>("/expenses", payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expenses"] }),
  });
}

export function useDeleteExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/expenses/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expenses"] }),
  });
}

export function useUploadExpenseBill(expenseId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.upload<ExpenseDTO>(`/expenses/${expenseId}/bills`, file, "bill"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expenses"] }),
  });
}
