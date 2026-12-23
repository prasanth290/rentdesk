import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatCentsINR, formatDDMMYYYY, toCents, isQuotationId } from "@aeoncare/shared";
import { EmptyState, TableSkeleton } from "../../components/Placeholders.js";
import { Header } from "../../components/layout/Header.js";
import { Modal } from "../../components/Modal.js";
import { useUsers } from "../../hooks/useAssets.js";
import {
  useExpenses,
  useExpenseCategories,
  useCreateExpenseCategory,
  useCreateExpense,
  useDeleteExpense,
  type ExpenseFilters,
} from "../../hooks/useExpenses.js";

function CreateExpenseModal({ onClose }: { onClose: () => void }) {
  const { data: categories = [] } = useExpenseCategories();
  const { data: users = [] } = useUsers();
  const createCategory = useCreateExpenseCategory();
  const createExpense = useCreateExpense();

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [userId, setUserId] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    if (!title.trim() || !price) {
      setError("Title and price are required");
      return;
    }
    try {
      await createExpense.mutateAsync({
        title: title.trim(),
        expenseDate: new Date(expenseDate).toISOString(),
        expenseType: "global",
        categoryId: categoryId === "" ? null : categoryId,
        userId: userId === "" ? null : userId,
        amountCents: toCents(Number(price)),
        notes: notes || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create expense");
    }
  }

  return (
    <Modal title="New Expense" onClose={onClose}>
      <div className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Title*</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Price (₹)*</span>
          <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Expense date</span>
          <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <div className="text-sm">
          <span className="mb-1 block font-medium text-ink">Expense category</span>
          <div className="flex items-center gap-2">
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")} className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2">
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="New category name" className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2 text-xs" />
            <button
              type="button"
              onClick={async () => {
                if (!newCategoryName.trim()) return;
                const created = await createCategory.mutateAsync(newCategoryName.trim());
                setCategoryId(created.id);
                setNewCategoryName("");
              }}
              className="whitespace-nowrap text-xs font-medium text-primary hover:underline"
            >
              + Add
            </button>
          </div>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Expense by</span>
          <select value={userId} onChange={(e) => setUserId(e.target.value ? Number(e.target.value) : "")} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2">
            <option value="">—</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
      </div>

      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button type="button" onClick={handleSubmit} disabled={createExpense.isPending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60">
          {createExpense.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

export function ExpensesPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [expenseType, setExpenseType] = useState<"global" | "rentout" | undefined>(undefined);
  const [showCreate, setShowCreate] = useState(false);

  const { data: categories = [] } = useExpenseCategories();
  const filters: ExpenseFilters = { q: q || undefined, categoryId, expenseType };
  const { data: expenses = [], isLoading } = useExpenses(filters);
  const pg = usePagination(expenses);
  const deleteExpense = useDeleteExpense();

  const total = expenses.reduce((s, e) => s + e.amountCents, 0);

  return (
    <>
      <Header title="Expenses" subtitle="Global and rentout-tied business costs" />

      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input type="search" placeholder="Search by number or title..." value={q} onChange={(e) => setQ(e.target.value)} className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
        <select className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" value={categoryId ?? ""} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={expenseType ?? ""}
          onChange={(e) => setExpenseType(e.target.value === "" ? undefined : (e.target.value as "global" | "rentout"))}
        >
          <option value="">All types</option>
          <option value="global">Global expense</option>
          <option value="rentout">Rentout expense</option>
        </select>
        <button type="button" onClick={() => setShowCreate(true)} className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          + Expense
        </button>
      </div>

      {isLoading ? (
        <TableSkeleton cols={6} label="Loading expenses" />
      ) : expenses.length === 0 ? (
        q || categoryId !== undefined || expenseType ? (
          <EmptyState title="No expenses match" body="Try another search, or clear the filters." onClear={() => (setQ(""), setCategoryId(undefined), setExpenseType(undefined))} />
        ) : (
          <EmptyState title="No expenses yet" body="Record running costs here (fuel, repairs, salaries), or against a single order from its Expenses tab." />
        )
      ) : (
        <TableCard pagination={pg} hasTotals>
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Number</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Title</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Category</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">User</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Type</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Price</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Notes</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{e.number}</td>
                  <td className="border-b border-line px-3 py-2.5 text-ink">{e.title}</td>
                  <td className="num border-b border-line px-3 py-2.5">{formatDDMMYYYY(e.expenseDate)}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{e.categoryName ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{e.userName ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    {e.expenseType === "rentout" && e.rentoutId ? (
                      <button
                        type="button"
                        onClick={() => navigate(isQuotationId(e.rentoutId!) ? `/quotations/${e.rentoutId}` : `/rentouts/${e.rentoutId}`)}
                        className="text-primary hover:underline"
                      >
                        {e.rentoutId}
                      </button>
                    ) : (
                      <span className="text-muted">Global</span>
                    )}
                  </td>
                  <td className="num border-b border-line px-3 py-2.5 font-medium">{formatCentsINR(e.amountCents)}</td>
                  <td className="max-w-[200px] whitespace-normal border-b border-line px-3 py-2.5 text-muted">{e.notes ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <button type="button" onClick={() => deleteExpense.mutate(e.id)} className="text-xs font-medium text-coral hover:underline">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {pg.showTotal ? (
            <tfoot>
              <tr className="text-sm font-semibold text-ink">
                <td colSpan={6} className="border-t border-black/10 px-3 py-2 text-right text-xs uppercase tracking-wide text-muted">
                  Total
                </td>
                <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(total)}</td>
                <td colSpan={2} className="border-t border-black/10 px-3 py-2" />
              </tr>
            </tfoot>
            ) : null}
          </table>
        </TableCard>
      )}

      {showCreate ? <CreateExpenseModal onClose={() => setShowCreate(false)} /> : null}
    </>
  );
}
