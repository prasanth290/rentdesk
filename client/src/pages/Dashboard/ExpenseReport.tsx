import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@aeoncare/shared";
import { useExpenseReport } from "../../hooks/useDashboard.js";
import { useBranch } from "../../state/branchStore.js";

export function ExpenseReport() {
  const { selectedBranchId } = useBranch();
  const [tab, setTab] = useState<"category" | "user">("category");
  const { data } = useExpenseReport(selectedBranchId);

  const chartData = tab === "category" ? data?.byCategory.map((r) => ({ name: r.category, amount: r.amount })) ?? [] : data?.byUser.map((r) => ({ name: r.user, amount: r.amount })) ?? [];

  return (
    <div className="rounded-xl border border-black/5 bg-surface p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-heading text-sm font-semibold text-ink">Expense report</h3>
        <div className="flex gap-1 rounded-lg border border-black/10 p-0.5">
          {(["category", "user"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${tab === t ? "bg-primary text-white" : "text-muted"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {data && <p className="num mb-2 text-xs text-muted">Total: {formatINR(data.total)}</p>}
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#13242015" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5E7B73" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#5E7B73" }} axisLine={false} tickLine={false} width={56} />
          <Tooltip formatter={(value: number) => formatINR(value)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          <Bar dataKey="amount" fill="#D6584A" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
