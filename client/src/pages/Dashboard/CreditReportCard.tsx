import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useUsers } from "../../hooks/useAssets.js";
import { useCreditReportFor } from "../../hooks/useDashboard.js";
import { EmptyChart, Loading, ReportCard, SelectField, rupees, rupeesCompact, useChartAnimation } from "./parts.js";

export function CreditReportCard() {
  const animate = useChartAnimation();
  const [user, setUser] = useState("");
  const { data: users = [] } = useUsers();
  const { data = [], isLoading } = useCreditReportFor(user ? Number(user) : undefined);
  const rows = data.filter((r) => r.credit !== 0 || r.expense !== 0);

  return (
    <ReportCard
      title="Credit report"
      controls={
        <SelectField
          label="User"
          placeholder="Select users"
          value={user}
          onChange={setUser}
          options={users.map((u) => ({ value: String(u.id), label: u.name }))}
          className="w-[170px]"
        />
      }
    >
      <div className="p-4">
        <p className="mb-3 text-xs text-muted">Rent collected on each person's rentouts against the expenses they logged.</p>
        {isLoading ? (
          <Loading className="h-[260px]" />
        ) : rows.length === 0 ? (
          <EmptyChart className="h-[260px]" />
        ) : (
          <>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="user" tick={{ fontSize: 11, fill: "#4B5563" }} tickLine={false} axisLine={{ stroke: "#E5E7EB" }} />
                  <YAxis tickFormatter={rupeesCompact} tick={{ fontSize: 11, fill: "#4B5563" }} axisLine={false} tickLine={false} width={52} />
                  <Tooltip formatter={(v: number) => rupees(v)} cursor={{ fill: "#F3F4F6" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Legend verticalAlign="top" align="left" iconType="square" wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} />
                  <Bar isAnimationActive={animate} dataKey="credit" name="Collected" fill="#3C9A3C" radius={[3, 3, 0, 0]} maxBarSize={26} />
                  <Bar isAnimationActive={animate} dataKey="expense" name="Expenses" fill="#D6584A" radius={[3, 3, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="mt-3 w-full text-xs">
              <thead>
                <tr className="text-left text-slate-600">
                  <th className="border-b border-line py-1.5 font-semibold">Person</th>
                  <th className="border-b border-line py-1.5 text-right font-semibold">Collected</th>
                  <th className="border-b border-line py-1.5 text-right font-semibold">Expenses</th>
                  <th className="border-b border-line py-1.5 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.user}>
                    <td className="border-b border-line py-1.5 text-ink">{r.user}</td>
                    <td className="num border-b border-line py-1.5 text-right">{rupees(r.credit)}</td>
                    <td className="num border-b border-line py-1.5 text-right">{rupees(r.expense)}</td>
                    <td className={`num border-b border-line py-1.5 text-right font-semibold ${r.balance < 0 ? "text-coral" : "text-ink"}`}>
                      {rupees(r.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </ReportCard>
  );
}
