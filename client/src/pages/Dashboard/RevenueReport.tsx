import { useState } from "react";
import { Link } from "react-router-dom";
import { Area, Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BOOKING_STATUSES } from "@aeoncare/shared";
import { useBranches } from "../../hooks/useAssets.js";
import { useRentRevenue } from "../../hooks/useDashboard.js";
import {
  ChartToggle,
  EmptyChart,
  Loading,
  PeriodPicker,
  ReportCard,
  SelectField,
  dotDate,
  pct,
  rupees,
  rupeesCompact,
  usePeriod,
  type ChartKind,
  useChartAnimation,
} from "./parts.js";

const REVENUE = "#3C9A3C";
const BALANCE = "#E2A33D";

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function RevenueReport({ branchId: globalBranchId }: { branchId?: number }) {
  const animate = useChartAnimation();
  const period = usePeriod("all");
  const [status, setStatus] = useState("all_others");
  const [branch, setBranch] = useState("");
  const [kind, setKind] = useState<ChartKind>("line");
  const { data: branches = [] } = useBranches();

  const branchId = branch ? Number(branch) : globalBranchId;
  const { data, isLoading } = useRentRevenue({ from: period.from, to: period.to, status, branchId });

  const points = (data?.points ?? []).map((p) => ({ ...p, label: dotDate(p.date) }));
  const unpaidShare = data ? pct(data.totalBalance, data.totalRevenue) : 0;

  const exportCsv = () =>
    data &&
    downloadCsv(`revenue-report-${period.from ?? "all"}-${period.to ?? "time"}.csv`, [
      ["Rent date", "Rent revenue", "Balance (unpaid)"],
      ...data.points.map((p) => [dotDate(p.date), p.revenue.toFixed(2), p.balance.toFixed(2)]),
      ["Total", data.totalRevenue.toFixed(2), data.totalBalance.toFixed(2)],
    ]);

  return (
    <ReportCard
      title="Revenue report"
      footnote={<>ⓘ Note: this filter applies only to the rent branch.</>}
      controls={
        <>
          <PeriodPicker period={period} prefix="Rent date" className="w-[330px]" />
          <SelectField
            label="Rent status"
            placeholder="All statuses"
            value={status === "all_others" ? "all_others" : status}
            onChange={(v) => setStatus(v || "all_others")}
            options={[{ value: "all_others", label: "All others" }, ...BOOKING_STATUSES.map((s) => ({ value: s, label: s }))]}
            className="w-[150px]"
          />
          <SelectField
            label="Branch"
            placeholder="Branch"
            value={branch}
            onChange={setBranch}
            options={branches.map((b) => ({ value: String(b.id), label: b.name }))}
            className="w-[150px]"
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data?.points.length}
            className="flex h-9 items-center gap-1.5 rounded-lg border-2 border-ink px-3 text-sm font-semibold text-ink hover:bg-background disabled:border-slate-300 disabled:text-slate-400"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M14 3h7v7M21 3l-9 9" />
              <path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
            </svg>
            Export
          </button>
        </>
      }
    >
      <div className="p-4">
        <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-line sm:grid-cols-2">
          <div className="border-b border-line px-3 py-2 sm:border-b-0 sm:border-r">
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <span className="h-2 w-2 rounded-sm" style={{ background: REVENUE }} />
              Rent revenue
              <span title="Rent collected (payments minus refunds) on rentouts in this period. Deposits are not counted.">ⓘ</span>
              <Link to="/payments" className="ml-1 rounded-md bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary hover:underline">
                Show payments ↗
              </Link>
            </p>
            <p className="num text-lg font-bold text-ink">{data ? rupees(data.totalRevenue) : "—"}</p>
          </div>
          <div className="relative px-3 py-2">
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <span className="h-2 w-2 rounded-sm" style={{ background: BALANCE }} />
              Balance (unpaid)
              <span className="ml-auto rounded-md bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-600" title="Unpaid balance as a share of rent revenue">
                {unpaidShare}%
              </span>
            </p>
            <p className="num text-lg font-bold text-ink">{data ? rupees(data.totalBalance) : "—"}</p>
            <span className="absolute bottom-0 left-0 h-0.5" style={{ width: `${Math.min(100, unpaidShare)}%`, background: BALANCE }} />
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <ChartToggle value={kind} onChange={setKind} kinds={["bar", "line", "area"]} />
        </div>

        {isLoading ? (
          <Loading className="mt-2 h-[300px]" />
        ) : points.length === 0 ? (
          <EmptyChart className="h-[300px]" text="No rentouts in this period" />
        ) : (
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  angle={-50}
                  textAnchor="end"
                  height={64}
                  interval="preserveStartEnd"
                  tickLine={false}
                  axisLine={{ stroke: "#E5E7EB" }}
                />
                <YAxis tickFormatter={rupeesCompact} tick={{ fontSize: 11, fill: "#4B5563" }} axisLine={false} tickLine={false} width={56} />
                <ReferenceLine y={0} stroke="#D1D5DB" />
                <Tooltip formatter={(v: number) => rupees(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend verticalAlign="top" align="left" iconType="plainline" wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} />
                {kind === "bar" ? (
                  <>
                    <Bar isAnimationActive={animate} dataKey="revenue" name="Revenue" fill={REVENUE} radius={[3, 3, 0, 0]} maxBarSize={18} />
                    <Bar isAnimationActive={animate} dataKey="balance" name="Balance (unpaid)" fill={BALANCE} radius={[3, 3, 0, 0]} maxBarSize={18} />
                  </>
                ) : kind === "area" ? (
                  <>
                    <Area isAnimationActive={animate} type="monotone" dataKey="revenue" name="Revenue" stroke={REVENUE} fill={REVENUE} fillOpacity={0.18} strokeWidth={2} />
                    <Area isAnimationActive={animate} type="monotone" dataKey="balance" name="Balance (unpaid)" stroke={BALANCE} fill={BALANCE} fillOpacity={0.18} strokeWidth={2} />
                  </>
                ) : (
                  <>
                    <Line isAnimationActive={animate} type="monotone" dataKey="revenue" name="Revenue" stroke={REVENUE} strokeWidth={2} dot={false} />
                    <Line isAnimationActive={animate} type="monotone" dataKey="balance" name="Balance (unpaid)" stroke={BALANCE} strokeWidth={2} dot={false} />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </ReportCard>
  );
}
