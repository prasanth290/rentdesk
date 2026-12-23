import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { RevenuePeriod } from "@aeoncare/shared";
import { useDashboardOverview } from "../../hooks/useDashboard.js";
import { rupees } from "./parts.js";

const PERIOD_LABEL: Record<RevenuePeriod, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  year: "This year",
  all: "All time",
};

const BEFORE_LABEL: Record<RevenuePeriod, string> = {
  today: "yesterday",
  week: "same days last week",
  month: "same days last month",
  year: "same days last year",
  all: "",
};

/** "▲ 12% vs same days last month (₹8,400)": this period so far against the same stretch before it. */
function RevenueTrend({ now, before, period }: { now: number; before: number; period: RevenuePeriod }) {
  const pct = before > 0 ? Math.round(((now - before) / before) * 100) : null;
  const up = now >= before;
  return (
    <p className="mt-0.5 text-[11px] text-muted" title={`${PERIOD_LABEL[period]} so far against the ${BEFORE_LABEL[period]}`}>
      {pct !== null ? <span className={up ? "font-semibold text-sage" : "font-semibold text-coral"}>{up ? "▲" : "▼"} {Math.abs(pct)}%</span> : null}{" "}
      vs {BEFORE_LABEL[period]} <span className="num">({rupees(before)})</span>
    </p>
  );
}

function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg className={className} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

function Cell({ to, icon, title, aside, children }: { to: string; icon: ReactNode; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-1 px-4 py-3">
      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-700">
        {icon}
        <Link to={to} className="truncate hover:text-primary hover:underline">
          {title}
        </Link>
        {aside ? <span className="ml-auto">{aside}</span> : null}
      </div>
      {children}
    </div>
  );
}

const Big = ({ children }: { children: ReactNode }) => <p className="num truncate text-xl font-bold text-ink">{children}</p>;

export function KpiStrip({ branchId }: { branchId?: number }) {
  const [period, setPeriod] = useState<RevenuePeriod>("month");
  const { data } = useDashboardOverview(branchId, period);
  const dash = "—";

  return (
    <div className="grid grid-cols-2 divide-line overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-3 md:divide-x xl:grid-cols-[1fr_1fr_1fr_1.4fr_1fr_1fr]">
      <Cell
        to="/rentouts"
        title="Rentout"
        icon={<Svg className="text-sage"><circle cx="9" cy="20" r="1.3" /><circle cx="17" cy="20" r="1.3" /><path d="M3 4h2l2.4 11h10.2L20 8H7" /></Svg>}
      >
        {/* Today's hand-overs and returns are in the Today panel above. */}
        <Big>{data?.rentouts.total ?? dash}</Big>
      </Cell>

      <Cell
        to="/quotations"
        title="Quotations"
        icon={<Svg className="text-primary"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.2" /></Svg>}
      >
        <Big>{data?.quotations ?? dash}</Big>
      </Cell>

      <Cell to="/customers" title="Customers" icon={<Svg className="text-primary"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" /></Svg>}>
        <Big>{data?.customers ?? dash}</Big>
      </Cell>

      <Cell
        to="/payments"
        title="Revenue"
        icon={<Svg className="text-primary"><path d="M7 4h11M7 9h11M7 4c4 0 6 1.5 6 5s-3 5-6 5l7 6" /></Svg>}
        aside={
          <label className="relative inline-flex items-center gap-0.5 rounded-md bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
            {PERIOD_LABEL[period]}
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="m6 9 6 6 6-6" /></svg>
            <select
              aria-label="Revenue period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as RevenuePeriod)}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {Object.entries(PERIOD_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        }
      >
        <Big>{data ? rupees(data.revenue.amount) : dash}</Big>
        {data?.revenue.previous !== undefined ? <RevenueTrend now={data.revenue.amount} before={data.revenue.previous} period={period} /> : null}
      </Cell>

      <Cell
        to="/inventory/stock"
        title="Stock overview"
        icon={<Svg className="text-amber"><path d="M3 10 12 4l9 6v10H3Z" /><path d="M7 20v-6h10v6" /></Svg>}
      >
        <p className="num text-xl font-bold text-ink" title="Available now / total units">
          {data ? data.stock.available : dash}
          <span className="text-sm font-medium text-muted"> / {data?.stock.total ?? dash}</span>
        </p>
      </Cell>

      <Cell to="/assets" title="Assets" icon={<Svg className="text-primary"><path d="M4 7l8-4 8 4-8 4-8-4Z" /><path d="M4 12l8 4 8-4M4 17l8 4 8-4" /></Svg>}>
        <Big>{data?.assets ?? dash}</Big>
      </Cell>
    </div>
  );
}
