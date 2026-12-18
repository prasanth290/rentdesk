import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useExpenseCategories } from "../../hooks/useExpenses.js";
import { useExpenseSummary } from "../../hooks/useDashboard.js";
import { EmptyChart, Loading, PeriodPicker, ReportCard, Segmented, SelectField, StatTile, dotDate, pct, rupees, rupeesCompact, usePeriod, useChartAnimation } from "./parts.js";

const COLOR = "#D6584A";

function change(current: number, previous: number) {
  if (!previous) return current ? <span className="text-coral">new this period</span> : <>– 0% vs previous period</>;
  const delta = Math.round(((current - previous) / previous) * 100);
  if (delta === 0) return <>– 0% vs previous period</>;
  // More spending is the bad direction.
  return (
    <span className={delta > 0 ? "text-coral" : "text-sage"}>
      {delta > 0 ? "▲" : "▼"} {Math.abs(delta)}% <span className="text-muted">vs previous period</span>
    </span>
  );
}

export function ExpensesCard() {
  const animate = useChartAnimation();
  const period = usePeriod("month");
  const [category, setCategory] = useState("");
  const [by, setBy] = useState<"category" | "person">("category");
  const { data: categories = [] } = useExpenseCategories();
  const { data, isLoading } = useExpenseSummary({ from: period.from, to: period.to, categoryIds: category || undefined });

  const rangeText = period.from && period.to ? `${dotDate(period.from)} – ${dotDate(period.to)}` : "All time";
  const slices = (by === "category" ? data?.byCategory : data?.byPerson) ?? [];
  const max = Math.max(1, ...slices.map((s) => s.amount));

  return (
    <ReportCard
      title="Expenses"
      controls={
        <>
          <PeriodPicker period={period} className="w-[320px]" />
          <SelectField
            label="Category"
            placeholder="Select categories"
            value={category}
            onChange={setCategory}
            options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
            className="w-[170px]"
          />
        </>
      }
    >
      <div className="space-y-3 p-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <StatTile
            label="Total spent"
            value={data ? rupees(data.totalSpent).replace(/\.00$/, "") : "—"}
            extra={data && period.unit !== "all" ? change(data.totalSpent, data.previousTotal) : undefined}
          />
          <StatTile label="Average per entry" value={data ? rupees(data.averagePerEntry).replace(/\.00$/, "") : "—"} />
          <StatTile label="Entries" value={data?.entries ?? "—"} />
        </div>

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1.4fr_1fr]">
          <div className="rounded-lg border border-line">
            <h3 className="border-b border-line px-3 py-2.5 text-sm font-semibold text-ink">Spending over time</h3>
            <div className="p-3">
              <p className="text-xs text-muted">{rangeText}</p>
              {isLoading ? (
                <Loading className="mt-2 h-[150px]" />
              ) : !data?.overTime.length ? (
                <EmptyChart className="h-[150px]" text="No expenses in this period" />
              ) : (
                <div className="h-[170px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.overTime.map((p) => ({ ...p, label: dotDate(p.date) }))} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#4B5563" }} tickLine={false} axisLine={{ stroke: "#E5E7EB" }} minTickGap={16} />
                      <YAxis tickFormatter={rupeesCompact} tick={{ fontSize: 10, fill: "#4B5563" }} axisLine={false} tickLine={false} width={48} />
                      <Tooltip formatter={(v: number) => rupees(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Area isAnimationActive={animate} type="monotone" dataKey="amount" name="Spent" stroke={COLOR} fill={COLOR} fillOpacity={0.15} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-line">
            <div className="border-b border-line px-3 py-2.5">
              <h3 className="mb-2 text-sm font-semibold text-ink">Where it went</h3>
              <Segmented
                value={by}
                onChange={setBy}
                options={[
                  { value: "category", label: "Category" },
                  { value: "person", label: "Person" },
                ]}
              />
            </div>
            <div className="p-3">
              {!slices.length ? (
                <p className="py-6 text-center text-sm text-muted">No expenses in this period</p>
              ) : (
                <ul className="space-y-2">
                  {slices.map((s) => (
                    <li key={s.label} className="text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="truncate text-ink">{s.label}</span>
                        <span className="num text-muted">
                          {rupees(s.amount).replace(/\.00$/, "")} · {pct(s.amount, data!.totalSpent)}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                        <div className="h-full rounded-full" style={{ width: `${(s.amount / max) * 100}%`, background: COLOR }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </ReportCard>
  );
}
