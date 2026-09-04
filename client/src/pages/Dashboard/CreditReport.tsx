import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@aeoncare/shared";
import { useCreditReport } from "../../hooks/useDashboard.js";

export function CreditReport() {
  const { data = [] } = useCreditReport();

  return (
    <div className="rounded-xl border border-black/5 bg-surface p-5 shadow-sm">
      <h3 className="mb-1 font-heading text-sm font-semibold text-ink">Credit report</h3>
      <p className="mb-3 text-xs text-muted">
        Approximation: revenue attributed to the creating user vs. their logged expenses (no separate credit ledger in this version).
      </p>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#13242015" vertical={false} />
          <XAxis dataKey="user" tick={{ fontSize: 11, fill: "#5E7B73" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#5E7B73" }} axisLine={false} tickLine={false} width={56} />
          <Tooltip formatter={(value: number) => formatINR(value)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="credit" name="Credit" fill="#4C9A73" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Expense" fill="#D6584A" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
