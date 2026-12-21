import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { BOOKING_STATUSES, STATUS_COLORS, formatCentsINR, formatDDMMYYYY, type BookingStatus, type RentReportGroup, type RentReportRowDTO } from "@aeoncare/shared";
import { FloatInput, FloatSelect } from "../../components/form/Float.js";
import { IconButton } from "../../components/Dropdown.js";
import { downloadCsv } from "../../components/table/RowActions.js";
import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useBranch } from "../../state/branchStore.js";
import { useBranches, useUsers } from "../../hooks/useAssets.js";
import { useCustomers } from "../../hooks/useCustomers.js";
import { useRentReport } from "../../hooks/useReportsV2.js";
import { DateRangeFilter, SummaryCard, presetRange, rangeLabel, type Range } from "./ReportParts.js";

const GROUPS: { id: RentReportGroup; label: string; col: string }[] = [
  { id: "order", label: "Order-wise", col: "Order" },
  { id: "customer", label: "Customer", col: "Customer" },
  { id: "assignee", label: "Assignee", col: "Assigned to" },
  { id: "asset", label: "Asset", col: "Asset" },
  { id: "status", label: "Status", col: "Status" },
  { id: "branch", label: "Branch", col: "Branch" },
];

const th = "whitespace-nowrap border-b border-line bg-tablehead px-3 py-3";
const td = "whitespace-nowrap border-b border-line px-3 py-2.5";
const money = (c: number) => formatCentsINR(c);
const rupees = (c: number) => (c / 100).toFixed(2);

export function RentReportsPage() {
  const { selectedBranchId } = useBranch();
  const [groupBy, setGroupBy] = useState<RentReportGroup>("order");
  const [range, setRange] = useState<Range>(() => presetRange("month"));
  const [branchId, setBranchId] = useState<number | "">(selectedBranchId ?? "");
  const [customerId, setCustomerId] = useState<number | "">("");
  const [assignedToId, setAssignedToId] = useState<number | "">("");
  const [statuses, setStatuses] = useState<BookingStatus[]>([]);
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [q, setQ] = useState("");
  const [panelOpen, setPanelOpen] = useState(() => !window.matchMedia("(max-width: 767px)").matches);

  const { data: branches = [] } = useBranches();
  const { data: users = [] } = useUsers();
  const { data: customers = [] } = useCustomers({});
  const { data, isLoading, isFetching, error } = useRentReport({
    ...range,
    groupBy,
    branchId: branchId || undefined,
    customerId: customerId || undefined,
    assignedToId: assignedToId || undefined,
    status: statuses.length ? statuses : undefined,
    includeCancelled,
  });

  const rows = useMemo(() => {
    const all = data?.rows ?? [];
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((r) => [r.label, r.customerName, r.mobile, r.assignedTo, r.status].some((v) => v?.toLowerCase().includes(needle)));
  }, [data, q]);
  const pg = usePagination(rows, 25);
  const t = data?.totals;
  const isOrder = groupBy === "order";
  const group = GROUPS.find((g) => g.id === groupBy)!;

  function reset() {
    setGroupBy("order");
    setRange(presetRange("month"));
    setBranchId("");
    setCustomerId("");
    setAssignedToId("");
    setStatuses([]);
    setIncludeCancelled(false);
    setQ("");
  }

  function exportCsv() {
    const head = isOrder
      ? ["Order", "Customer", "Mobile", "Assigned to", "Branch", "Status", "Rent from", "Rent to", "Days", "Grand total", "Paid", "Balance", "Deposit", "Discount"]
      : [group.col, "Orders", "Days", "Grand total", "Paid", "Balance", "Deposit", "Discount"];
    const body = rows.map((r) =>
      isOrder
        ? [r.label, r.customerName ?? "", r.mobile ?? "", r.assignedTo ?? "", r.branchName ?? "", r.status ?? "", r.rentFrom ? formatDDMMYYYY(r.rentFrom) : "", r.rentTo ? formatDDMMYYYY(r.rentTo) : "", r.days, rupees(r.grandTotalCents), rupees(r.paidCents), rupees(r.balanceCents), rupees(r.depositCents), rupees(r.discountCents)]
        : [r.label, r.orders, r.days, rupees(r.grandTotalCents), rupees(r.paidCents), rupees(r.balanceCents), rupees(r.depositCents), rupees(r.discountCents)],
    );
    downloadCsv(`rent-report-${groupBy}-${range.from}-to-${range.to}.csv`, [head, ...body]);
  }

  const moneyCells = (r: Omit<RentReportRowDTO, "key" | "label">) => (
    <>
      <td className={`${td} num text-right font-bold text-ink`}>{money(r.grandTotalCents)}</td>
      <td className={`${td} num text-right`}>{money(r.paidCents)}</td>
      <td className={clsx(td, "num text-right font-semibold", r.balanceCents > 0 ? "text-coral" : r.balanceCents < 0 ? "text-[#1F8A3A]" : "text-slate-500")}>{money(r.balanceCents)}</td>
      <td className={`${td} num text-right text-slate-600`}>{money(r.depositCents)}</td>
      <td className={`${td} num text-right text-slate-600`}>{money(r.discountCents)}</td>
    </>
  );

  return (
    <>
      <div className="mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <h1 className="text-lg font-bold text-ink">Rent reports</h1>
        <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">Type: {group.label}</span>
        <span className="text-xs text-muted">{rangeLabel(range)}</span>
        <div className="ml-auto flex items-center gap-2">
          <IconButton title="Download CSV" tone="green" onClick={exportCsv}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
          </IconButton>
          <IconButton title="Print" onClick={() => window.print()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>
          </IconButton>
        </div>
      </div>

      <div className="mx-3 mt-3 flex flex-col gap-3 md:flex-row md:items-start">
        {panelOpen ? (
          <aside className="w-full shrink-0 rounded-xl border border-line bg-surface print:hidden md:w-64">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
              <h2 className="text-sm font-bold text-ink">Filters</h2>
              <button type="button" onClick={() => setPanelOpen(false)} className="ml-auto text-xs text-muted hover:text-ink" aria-label="Hide filters">
                ‹ Hide
              </button>
            </div>
            <div className="flex flex-col gap-4 p-4">
              <FloatSelect label="Report type" value={groupBy} onChange={(e) => setGroupBy(e.target.value as RentReportGroup)}>
                {GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </FloatSelect>
              <DateRangeFilter value={range} onChange={setRange} />
              <FloatSelect alwaysFloat label="Branch" value={branchId} onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : "")}>
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </FloatSelect>
              <FloatSelect alwaysFloat label="Customer" value={customerId} onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : "")}>
                <option value="">All customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </FloatSelect>
              <FloatSelect alwaysFloat label="Assigned to" value={assignedToId} onChange={(e) => setAssignedToId(e.target.value ? Number(e.target.value) : "")}>
                <option value="">Everyone</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </FloatSelect>
              <fieldset>
                <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Status {statuses.length ? `(${statuses.length})` : "(all)"}</legend>
                <div className="flex flex-wrap gap-1">
                  {BOOKING_STATUSES.filter((s) => s !== "Cancelled").map((s) => {
                    const on = statuses.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setStatuses(on ? statuses.filter((x) => x !== s) : [...statuses, s])}
                        className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                        style={{ borderColor: STATUS_COLORS[s], background: on ? STATUS_COLORS[s] : "transparent", color: on ? "#fff" : STATUS_COLORS[s] }}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={includeCancelled} onChange={(e) => setIncludeCancelled(e.target.checked)} />
                Include cancelled rents
              </label>
              <button type="button" onClick={reset} className="self-start text-sm font-semibold text-primary hover:underline">
                Reset filters
              </button>
            </div>
          </aside>
        ) : (
          <button type="button" onClick={() => setPanelOpen(true)} className="self-start rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-primary print:hidden">
            › Filters
          </button>
        )}

        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <SummaryCard label="Orders" value={t ? t.orders : "—"} sub={t ? `${t.days} rental days` : undefined} />
            <SummaryCard label="Grand total" value={t ? money(t.grandTotalCents) : "—"} sub={t && t.discountCents ? `after ${money(t.discountCents)} discount` : undefined} />
            <SummaryCard label="Collected" tone="green" value={t ? money(t.paidCents) : "—"} sub={t && t.grandTotalCents ? `${Math.round((t.paidCents / t.grandTotalCents) * 100)}% of billed` : undefined} />
            <SummaryCard label="Balance due" tone={t && t.balanceCents > 0 ? "red" : undefined} value={t ? money(t.balanceCents) : "—"} sub={t ? `Deposits held ${money(t.depositCents)}` : undefined} />
          </div>

          <div className="mt-3 flex items-center gap-3">
            <FloatInput label={isOrder ? "Search order, customer, mobile" : `Search ${group.col.toLowerCase()}`} type="search" className="w-full sm:w-80" value={q} onChange={(e) => setQ(e.target.value)} />
            {isFetching && !isLoading ? <span className="text-xs text-muted">Updating…</span> : null}
          </div>

          {error ? (
            <p className="mt-3 rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{(error as Error).message}</p>
          ) : isLoading ? (
            <p className="p-8 text-center text-sm text-muted">Building report…</p>
          ) : rows.length === 0 ? (
            <p className="mt-3 rounded-xl border border-line bg-surface p-8 text-center text-sm text-muted">No rentouts start in this period with these filters.</p>
          ) : (
            <div className="-mx-3">
              <TableCard pagination={pg} hasTotals>
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-left text-xs font-semibold text-slate-600">
                      {isOrder ? (
                        <>
                          <th className={th}>Order</th>
                          <th className={th}>Customer</th>
                          <th className={th}>Assigned to</th>
                          <th className={th}>Status</th>
                          <th className={th}>Rent from</th>
                          <th className={th}>Rent to</th>
                          <th className={`${th} text-right`}>Days</th>
                        </>
                      ) : (
                        <>
                          <th className={th}>{group.col}</th>
                          <th className={`${th} text-right`}>Orders</th>
                          <th className={`${th} text-right`}>Days</th>
                        </>
                      )}
                      <th className={`${th} text-right`}>Grand total</th>
                      <th className={`${th} text-right`}>Paid</th>
                      <th className={`${th} text-right`}>Balance</th>
                      <th className={`${th} text-right`}>Deposit</th>
                      <th className={`${th} text-right`}>Discount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pg.pageItems.map((r) => (
                      <tr key={r.key} className="hover:bg-slate-50">
                        {isOrder ? (
                          <>
                            <td className={td}>
                              <Link to={`/rentouts/${r.rentoutId}`} className="font-semibold text-primary hover:underline">
                                {r.label}
                              </Link>
                            </td>
                            <td className={td}>
                              <span className="font-semibold text-ink">{r.customerName}</span>
                              {r.mobile ? <span className="block text-[11px] text-muted">{r.mobile}</span> : null}
                            </td>
                            <td className={`${td} text-slate-700`}>{r.assignedTo ?? "—"}</td>
                            <td className={td}>
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: STATUS_COLORS[r.status!] }}>
                                <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLORS[r.status!] }} />
                                {r.status}
                              </span>
                            </td>
                            <td className={`${td} num`}>{formatDDMMYYYY(r.rentFrom!)}</td>
                            <td className={`${td} num`}>{formatDDMMYYYY(r.rentTo!)}</td>
                            <td className={`${td} num text-right`}>{r.days}</td>
                          </>
                        ) : (
                          <>
                            <td className={`${td} max-w-[320px] truncate font-semibold text-ink`} title={r.label}>
                              {groupBy === "status" ? <span style={{ color: STATUS_COLORS[r.label as BookingStatus] }}>{r.label}</span> : r.label}
                            </td>
                            <td className={`${td} num text-right`}>{r.orders}</td>
                            <td className={`${td} num text-right`}>{r.days}</td>
                          </>
                        )}
                        {moneyCells(r)}
                      </tr>
                    ))}
                  </tbody>
                  {pg.showTotal && t ? (
                    <tfoot className="font-bold text-ink">
                      <tr className="bg-tablehead">
                        <td className="border-t border-line px-3 py-2.5" colSpan={isOrder ? 6 : 1}>
                          {q ? "Total (all matches before search)" : "Total"}
                        </td>
                        {!isOrder ? <td className="num border-t border-line px-3 py-2.5 text-right">{t.orders}</td> : null}
                        <td className="num border-t border-line px-3 py-2.5 text-right">{t.days}</td>
                        <td className="num border-t border-line px-3 py-2.5 text-right">{money(t.grandTotalCents)}</td>
                        <td className="num border-t border-line px-3 py-2.5 text-right">{money(t.paidCents)}</td>
                        <td className="num border-t border-line px-3 py-2.5 text-right">{money(t.balanceCents)}</td>
                        <td className="num border-t border-line px-3 py-2.5 text-right">{money(t.depositCents)}</td>
                        <td className="num border-t border-line px-3 py-2.5 text-right">{money(t.discountCents)}</td>
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </TableCard>
            </div>
          )}
          {groupBy === "asset" ? <p className="mt-2 text-xs text-muted">Orders with several assets are split between them by each line's share of the rent, so asset totals add up to the order totals.</p> : null}
        </div>
      </div>
    </>
  );
}
