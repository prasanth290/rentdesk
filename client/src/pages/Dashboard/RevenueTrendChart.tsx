import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BOOKING_STATUSES, formatDDMMYYYY, formatINR } from "@aeoncare/shared";
import type { BookingStatus } from "@aeoncare/shared";
import { useRevenueTrend } from "../../hooks/useDashboard.js";
import { useBranch } from "../../state/branchStore.js";

const inputClass =
  "rounded-lg border border-black/10 bg-background px-2.5 py-1.5 text-xs text-ink focus-visible:ring-2 focus-visible:ring-primary";

export function RevenueTrendChart() {
  const { selectedBranchId } = useBranch();
  const [view, setView] = useState<"day" | "week" | "month">("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<BookingStatus | "">("");

  const { data, isLoading } = useRevenueTrend({
    branchId: selectedBranchId,
    view,
    from: from || undefined,
    to: to || undefined,
    status: status || undefined,
  });

  const peak = useMemo(() => {
    if (!data?.points.length) return undefined;
    return data.points.reduce((max, p) => (p.amount > max.amount ? p : max), data.points[0]);
  }, [data]);

  return (
    <div className="rounded-xl border border-black/5 bg-surface p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-sm font-semibold text-ink">Revenue trend</h3>
          {data && <p className="num text-xs text-muted">Total: {formatINR(data.totalRevenue)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
          <select className={inputClass} value={view} onChange={(e) => setView(e.target.value as typeof view)}>
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | "")}>
            <option value="">All statuses</option>
            {BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-sm text-muted">Loading…</p>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={data?.points ?? []} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F5D52" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#0F5D52" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#13242015" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: "#5E7B73" }}
              tickFormatter={(d) => formatDDMMYYYY(d)}
              axisLine={false}
              tickLine={false}
            />
            <YAxis tick={{ fontSize: 11, fill: "#5E7B73" }} axisLine={false} tickLine={false} width={56} />
            <Tooltip
              formatter={(value: number) => formatINR(value)}
              labelFormatter={(d) => formatDDMMYYYY(d as string)}
              contentStyle={{ borderRadius: 8, border: "1px solid #13242015", fontSize: 12 }}
            />
            <Area type="monotone" dataKey="amount" stroke="#0F5D52" strokeWidth={2} fill="url(#revenueFill)" />
            {peak && (
              <ReferenceDot
                x={peak.date}
                y={peak.amount}
                r={4}
                fill="#E2A33D"
                stroke="#FFFFFF"
                strokeWidth={2}
                label={{ value: `Peak: ${formatINR(peak.amount)}`, position: "top", fontSize: 11, fill: "#132420" }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
