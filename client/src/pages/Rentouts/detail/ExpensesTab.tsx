import { useState } from "react";
import type { RentoutDTO } from "@aeoncare/shared";
import { formatCentsINR, formatDDMMYYYY } from "@aeoncare/shared";
import { useAddExpense, useRentoutExpenses } from "../../../hooks/useRentouts.js";
import { useExpenseCategories } from "../../../hooks/useExpenses.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function ExpensesTab({ rentout }: { rentout: RentoutDTO }) {
  const { data: expenses = [], isLoading } = useRentoutExpenses(rentout.id);
  const { data: categories = [] } = useExpenseCategories();
  const addExpense = useAddExpense(rentout.id);
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [amount, setAmount] = useState("");

  const total = expenses.reduce((s, e) => s + e.amountCents, 0);

  async function submit() {
    if (!amount) return;
    await addExpense.mutateAsync({
      expenseDate: new Date().toISOString().slice(0, 10),
      categoryId: categoryId === "" ? null : categoryId,
      amountCents: Math.round(Number(amount) * 100),
    });
    setAmount("");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-black/5 p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Category</span>
          <select
            className={inputClass}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")}
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Amount</span>
          <input type="number" className={`${inputClass} w-32`} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <button
          type="button"
          disabled={!amount || addExpense.isPending}
          onClick={submit}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          Add expense
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : expenses.length === 0 ? (
        <p className="text-sm text-muted">No expenses recorded for this rentout.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-black/5">
          <table className="w-full min-w-[500px] text-sm">
            <thead>
              <tr className="text-left text-xs font-medium uppercase tracking-wide text-muted">
                <th className="border-b border-black/5 bg-background px-3 py-2">Date</th>
                <th className="border-b border-black/5 bg-background px-3 py-2">Category</th>
                <th className="border-b border-black/5 bg-background px-3 py-2">User</th>
                <th className="border-b border-black/5 bg-background px-3 py-2">Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className="num border-b border-black/5 px-3 py-2">{formatDDMMYYYY(e.expenseDate)}</td>
                  <td className="border-b border-black/5 px-3 py-2 text-ink">{e.categoryName ?? "—"}</td>
                  <td className="border-b border-black/5 px-3 py-2 text-muted">{e.userName ?? "—"}</td>
                  <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(e.amountCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-sm font-semibold text-ink">
                <td colSpan={3} className="border-t border-black/10 px-3 py-2 text-right text-xs uppercase tracking-wide text-muted">
                  Total
                </td>
                <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
