import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { addDays, addMonths, differenceInCalendarDays, endOfMonth, format, startOfMonth } from "date-fns";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCentsINR, type PnlBasis } from "@aeoncare/shared";
import { Dropdown } from "../../components/Dropdown.js";
import { downloadCsv } from "../../components/table/RowActions.js";
import { useBranch } from "../../state/branchStore.js";
import { useProfitLoss } from "../../hooks/useReportsV2.js";
import { useChartAnimation } from "../Dashboard/parts.js";
import { DateRangeFilter, presetRange, type Range } from "./ReportParts.js";

const money = (c: number) => formatCentsINR(c);
const d = (s: string) => new Date(`${s}T00:00:00`);
const ymd = (x: Date) => format(x, "yyyy-MM-dd");
const short = (s: string) => format(d(s), "dd.MM.yyyy");

/** Move a range back/forward by its own length; whole months move by a month. */
function shift(r: Range, dir: 1 | -1): Range {
  const from = d(r.from);
  const to = d(r.to);
  if (ymd(startOfMonth(from)) === r.from && ymd(endOfMonth(from)) === r.to) {
    const m = addMonths(from, dir);
    return { from: ymd(startOfMonth(m)), to: ymd(endOfMonth(m)) };
  }
  const len = differenceInCalendarDays(to, from) + 1;
  return { from: ymd(addDays(from, dir * len)), to: ymd(addDays(to, dir * len)) };
}

function Change({ now, before, invert }: { now: number; before: number; invert?: boolean }) {
  if (before === 0) return <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">{now === 0 ? "—" : "new"}</span>;
  const pct = ((now - before) / Math.abs(before)) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  return (
    <span className={clsx("num rounded-md px-1.5 py-0.5 text-[11px] font-bold", good ? "bg-[#E3F6E8] text-[#1F8A3A]" : "bg-[#FDE8EA] text-[#C0392B]")}>
      {up ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

function ShareList({ items, total, color }: { items: { label: string; amountCents: number }[]; total: number; color: string }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((i) => {
        const pct = total > 0 ? (i.amountCents / total) * 100 : 0;
        return (
          <li key={i.label}>
            <div className="flex items-center gap-2 text-sm">
              <span className="h-2 w-2 rounded-full" style={{ background: color }} />
              <span className="text-ink">{i.label}</span>
              <span className="num ml-auto font-bold text-ink">{money(i.amountCents)}</span>
              <span className="num w-12 rounded-md bg-slate-100 px-1.5 py-0.5 text-center text-[11px] font-semibold text-slate-600">{pct.toFixed(0)}%</span>
            </div>
            <div className="ml-4 mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

type Tab = "overview" | "statement" | "transactions";

export function ProfitLossPage() {
  const { selectedBranchId } = useBranch();
  const [range, setRange] = useState<Range>(() => presetRange("month"));
  const [basis, setBasis] = useState<PnlBasis>("received");
  const [tab, setTab] = useState<Tab>("overview");
  const [months, setMonths] = useState(6);
  const animate = useChartAnimation();
  const { data: r, isLoading, isFetching, error, refetch, dataUpdatedAt } = useProfitLoss({ ...range, basis, branchId: selectedBranchId, months });

  const noCosts = r && r.moneyOutCents === 0 && r.moneyInCents > 0;
  const rangeText = `${short(range.from)} – ${short(range.to)}`;

  function exportCsv() {
    if (!r) return;
    downloadCsv(`profit-loss-${range.from}-to-${range.to}.csv`, [
      ["Date", "Type", "Reference", "Description", "Amount"],
      ...r.transactions.map((t) => [short(t.date), t.kind, t.reference, t.description, (t.amountCents / 100).toFixed(2)]),
      [],
      ["", "", "", "Money in", (r.moneyInCents / 100).toFixed(2)],
      ["", "", "", "Money out", (-r.moneyOutCents / 100).toFixed(2)],
      ["", "", "", "Profit", (r.profitCents / 100).toFixed(2)],
    ]);
  }

  return (
    <div className="mx-3 mt-3 flex flex-col gap-3 pb-6">
      <div className="rounded-xl border border-line bg-surface px-5 py-4">
        <div className="flex flex-wrap items-start gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink">Profit & Loss</h1>
            <p className="text-sm text-muted">How much did the business make, and where did the money come from and go?</p>
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs text-muted">
            {dataUpdatedAt ? <span>As of {format(dataUpdatedAt, "HH:mm")}</span> : null}
            <button type="button" onClick={() => refetch()} title="Refresh" aria-label="Refresh" className="rounded-md p-1.5 hover:bg-background">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={clsx(isFetching && "animate-spin")}>
                <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
              </svg>
            </button>
            <button type="button" onClick={exportCsv} disabled={!r} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background">
              Export CSV
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-full border border-slate-300">
            <button type="button" onClick={() => setRange(shift(range, -1))} aria-label="Previous period" className="px-3 py-1.5 hover:bg-background">
              ‹
            </button>
            <Dropdown
              panelClassName="w-72 p-3"
              trigger={() => (
                <span className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm font-semibold text-ink">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path d="M3 10h18M8 3v4M16 3v4" />
                  </svg>
                  <span className="num font-normal text-slate-600">{rangeText}</span>▾
                </span>
              )}
            >
              <DateRangeFilter value={range} onChange={setRange} />
            </Dropdown>
            <button type="button" onClick={() => setRange(shift(range, 1))} aria-label="Next period" className="px-3 py-1.5 hover:bg-background">
              ›
            </button>
          </div>
          <div className="flex overflow-hidden rounded-full border border-slate-300 text-sm font-semibold">
            {(["received", "billed"] as const).map((b) => (
              <button key={b} type="button" onClick={() => setBasis(b)} className={clsx("px-4 py-1.5 capitalize", basis === b ? "bg-primary-soft text-primary" : "text-ink hover:bg-background")}>
                {b}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          {basis === "received"
            ? "Cash basis: money counted on the day it was received or paid out. Amounts include GST; deposits are not income."
            : "Billed basis: rentouts counted at their full grand total on their start date, whether paid yet or not."}
        </p>
      </div>

      {error ? <p className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{(error as Error).message}</p> : null}
      {isLoading || !r ? (
        !error ? <p className="p-8 text-center text-sm text-muted">Working out the numbers…</p> : null
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface px-4 py-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Money in</p>
                <Change now={r.moneyInCents} before={r.previous.moneyInCents} />
              </div>
              <p className="num mt-1 text-2xl font-bold text-[#1F8A3A]">{money(r.moneyInCents)}</p>
              <p className="text-xs text-muted">{basis === "received" ? "Rent payments received" : "Rent orders billed"}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface px-4 py-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Money out</p>
                <Change now={r.moneyOutCents} before={r.previous.moneyOutCents} invert />
              </div>
              <p className="num mt-1 text-2xl font-bold text-ink">{money(r.moneyOutCents)}</p>
              <p className="text-xs text-muted">Expenses and refunds</p>
            </div>
            <div className={clsx("rounded-xl border px-4 py-3", noCosts ? "border-[#F4C77B] bg-[#FFF9EC]" : r.profitCents < 0 ? "border-[#F5C2C7] bg-[#FFF5F5]" : "border-line bg-surface")}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">{r.profitCents < 0 ? "Loss" : "Profit left"}</p>
                <Change now={r.profitCents} before={r.previous.profitCents} />
              </div>
              <p className={clsx("num mt-1 text-2xl font-bold", noCosts ? "text-[#B7791F]" : r.profitCents < 0 ? "text-coral" : "text-[#1F8A3A]")}>{money(r.profitCents)}</p>
              {noCosts ? (
                <p className="text-xs text-[#B7791F]">
                  ⚠ No costs recorded — profit may be overstated.{" "}
                  <Link to="/expenses" className="font-semibold underline">
                    Add expense
                  </Link>
                </p>
              ) : (
                <p className="text-xs text-muted">Money in minus money out</p>
              )}
            </div>
          </div>
          <p className="text-xs text-muted">
            {r.profitCents === r.previous.profitCents
              ? "Same result as"
              : `${r.profitCents > r.previous.profitCents ? "Profit rose" : "Profit fell"} by ${money(Math.abs(r.profitCents - r.previous.profitCents))} compared with`}{" "}
            the previous period ({short(r.previous.from)} – {short(r.previous.to)}).
          </p>

          <div className="flex gap-5 border-b border-line">
            {(["overview", "statement", "transactions"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={clsx("-mb-px border-b-2 px-1 pb-2 text-sm font-semibold capitalize", tab === t ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-ink")}>
                {t}
                {t === "transactions" ? <span className="ml-1 text-xs font-normal text-muted">({r.transactions.length})</span> : null}
              </button>
            ))}
          </div>

          {tab === "overview" ? (
            <>
              <div className="grid gap-3 lg:grid-cols-2">
                <section className="rounded-xl border border-line bg-surface p-4">
                  <h2 className="mb-3 text-sm font-bold text-ink">Where the money came from</h2>
                  {r.moneyInCents ? <ShareList items={r.income} total={r.moneyInCents} color="#2FB344" /> : <p className="text-sm text-muted">No income in this period.</p>}
                </section>
                <section className="rounded-xl border border-line bg-surface p-4">
                  <h2 className="mb-3 text-sm font-bold text-ink">Where the money went</h2>
                  {r.costs.length ? <ShareList items={r.costs} total={r.moneyOutCents} color="#E5484D" /> : <p className="text-sm text-muted">ⓘ No costs in this period.</p>}
                </section>
              </div>

              <section className="rounded-xl border border-line bg-surface p-4">
                <h2 className="text-sm font-bold text-ink">
                  Balances held <span className="text-xs font-normal text-muted">money held or owed right now — not income or cost of the period</span>
                </h2>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <Link to="/rentouts" className="rounded-lg border border-line p-3 hover:border-primary">
                    <p className="text-sm font-semibold text-ink">To collect from customers</p>
                    <p className="num text-xl font-bold text-ink">{money(r.toCollectCents)}</p>
                    <p className="text-xs text-muted">
                      {r.toCollectOrders} unpaid order{r.toCollectOrders === 1 ? "" : "s"}, as of now
                    </p>
                  </Link>
                  <div className="rounded-lg border border-line p-3">
                    <p className="text-sm font-semibold text-ink">Deposits to return</p>
                    <p className="num text-xl font-bold text-ink">{money(r.depositsHeldCents)}</p>
                    <p className="text-xs text-muted">Held for customers, not your income</p>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-sm font-bold text-ink">Last {months} months</h2>
                  <select aria-label="Months to show" value={months} onChange={(e) => setMonths(Number(e.target.value))} className="ml-auto h-8 rounded-md border border-line px-2 text-xs">
                    {[3, 6, 12].map((m) => (
                      <option key={m} value={m}>
                        {m} months
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-2 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={r.months.map((m) => ({ ...m, label: format(d(`${m.month}-01`), "MMM yy"), in: m.moneyInCents / 100, out: m.moneyOutCents / 100, profit: m.profitCents / 100 }))}>
                      <CartesianGrid stroke="#E3E8EF" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} width={70} tickFormatter={(v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`} />
                      <Tooltip formatter={(v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="in" name="Money in" fill="#2FB344" radius={[3, 3, 0, 0]} isAnimationActive={animate} />
                      <Bar dataKey="out" name="Money out" fill="#E5484D" radius={[3, 3, 0, 0]} isAnimationActive={animate} />
                      <Line dataKey="profit" name="Profit" stroke="#1E4882" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={animate} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </>
          ) : null}

          {tab === "statement" ? (
            <section className="max-w-2xl rounded-xl border border-line bg-surface p-5">
              <h2 className="text-sm font-bold text-ink">Statement · {rangeText}</h2>
              <table className="mt-3 w-full text-sm">
                <tbody>
                  <tr>
                    <td colSpan={2} className="pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                      Income
                    </td>
                  </tr>
                  {r.income.map((i) => (
                    <tr key={i.label}>
                      <td className="py-1 pl-3 text-ink">{i.label}</td>
                      <td className="num py-1 text-right">{money(i.amountCents)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-line font-semibold">
                    <td className="py-1.5">Total income</td>
                    <td className="num py-1.5 text-right">{money(r.moneyInCents)}</td>
                  </tr>
                  <tr>
                    <td colSpan={2} className="pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                      Costs
                    </td>
                  </tr>
                  {r.costs.length ? (
                    r.costs.map((c) => (
                      <tr key={c.label}>
                        <td className="py-1 pl-3 text-ink">{c.label}</td>
                        <td className="num py-1 text-right">({money(c.amountCents)})</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-1 pl-3 text-muted" colSpan={2}>
                        None recorded
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-line font-semibold">
                    <td className="py-1.5">Total costs</td>
                    <td className="num py-1.5 text-right">({money(r.moneyOutCents)})</td>
                  </tr>
                  <tr className="border-t-2 border-ink text-base font-bold">
                    <td className="py-2">{r.profitCents < 0 ? "Net loss" : "Net profit"}</td>
                    <td className={clsx("num py-2 text-right", r.profitCents < 0 ? "text-coral" : "text-[#1F8A3A]")}>{money(r.profitCents)}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          ) : null}

          {tab === "transactions" ? (
            <section className="overflow-hidden rounded-xl border border-line bg-surface">
              {r.transactions.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted">No transactions in this period.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-tablehead text-left text-xs font-semibold text-slate-600">
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Reference</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.transactions.map((t, i) => (
                      <tr key={i} className="border-t border-line hover:bg-slate-50">
                        <td className="num px-3 py-2">{short(t.date)}</td>
                        <td className="px-3 py-2 capitalize text-slate-700">{t.kind}</td>
                        <td className="px-3 py-2 font-semibold">
                          {t.kind === "expense" ? (
                            t.reference
                          ) : (
                            <Link to={`/rentouts/${t.reference}`} className="text-primary hover:underline">
                              {t.reference}
                            </Link>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{t.description}</td>
                        <td className={clsx("num px-3 py-2 text-right font-bold", t.amountCents < 0 ? "text-coral" : "text-[#1F8A3A]")}>{money(t.amountCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
