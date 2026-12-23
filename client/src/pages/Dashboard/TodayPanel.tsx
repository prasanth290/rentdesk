import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { formatCentsINR, formatDDMMYYYY, formatTime12, type DashboardTodayDTO, type TodayListDTO, type TodayOrderDTO } from "@aeoncare/shared";
import { api } from "../../lib/api.js";
import { Bone } from "../../components/Placeholders.js";

/** The dashboard's first card: what needs doing today, each row opening its order. */
export function TodayPanel({ branchId }: { branchId?: number }) {
  const q = useQuery({
    queryKey: ["dashboard", "today", branchId ?? null],
    queryFn: () => api.get<DashboardTodayDTO>(`/dashboard/today${branchId ? `?branchId=${branchId}` : ""}`),
    refetchInterval: 5 * 60_000,
  });
  const d = q.data;

  return (
    <section aria-label="Today" className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
      <TodayCard
        title="To hand over"
        tone="blue"
        list={d?.handover}
        loading={q.isLoading}
        empty="Nothing to hand over today."
        all="/rentouts?delivery=bytoday&status=Upcoming&status=Postponed&status=Partially%20delivered"
        icon={<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M6 19a1.5 1.5 0 1 0 0-.01M17 19a1.5 1.5 0 1 0 0-.01" />}
        note={(o) => (o.late ? <span className="font-medium text-coral">Was due {formatDDMMYYYY(o.day)}</span> : o.time ? formatTime12(o.time) : "Today")}
      />
      <TodayCard
        title="Due back today"
        tone="amber"
        list={d?.returns}
        loading={q.isLoading}
        empty="Nothing due back today."
        all="/rentouts?return=today&status=Delivered&status=Partially%20delivered&status=Ongoing&status=Overdue"
        icon={<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />}
        note={(o) => (o.time ? formatTime12(o.time) : "Today")}
      />
      <TodayCard
        title="Overdue returns"
        tone="red"
        list={d?.overdue}
        loading={q.isLoading}
        empty="No overdue returns."
        all="/rentouts?return=overdue&status=Delivered&status=Partially%20delivered&status=Ongoing&status=Overdue"
        icon={<path d="M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />}
        note={(o) => <span className="font-medium text-coral">Due {formatDDMMYYYY(o.day)}</span>}
      />
      <TodayCard
        title="Balances to collect"
        tone="green"
        list={d?.balances}
        loading={q.isLoading}
        empty="No balances to collect."
        headline={d?.balances.count ? formatCentsINR(d.balances.totalCents) : undefined}
        icon={<path d="M7 4h11M7 9h11M7 4c4 0 6 1.5 6 5s-3 5-6 5l7 6" />}
        note={(o) => <span className="num font-semibold text-ink">{formatCentsINR(o.balanceCents ?? 0)}</span>}
      />
    </section>
  );
}

const TONE = {
  blue: "bg-primary-soft text-primary",
  amber: "bg-amber/15 text-[#8A5A0B]",
  red: "bg-coral/10 text-coral",
  green: "bg-sage/15 text-sage",
};

function TodayCard({
  title,
  tone,
  list,
  loading,
  empty,
  all,
  icon,
  note,
  headline,
}: {
  title: string;
  tone: keyof typeof TONE;
  list?: TodayListDTO;
  loading: boolean;
  empty: string;
  all?: string;
  icon: ReactNode;
  note: (o: TodayOrderDTO) => ReactNode;
  headline?: string;
}) {
  const count = list?.count ?? 0;
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", TONE[tone])}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {icon}
          </svg>
        </span>
        <h2 className="flex-1 text-sm font-semibold text-ink">{title}</h2>
        <span className={clsx("num rounded-full px-2 py-0.5 text-xs font-bold", count ? TONE[tone] : "bg-slate-100 text-muted")}>{loading ? "…" : count}</span>
      </div>
      {headline ? <p className="num px-4 pt-3 text-lg font-bold text-ink">{headline}</p> : null}
      <ul className="flex-1 px-2 py-2">
        {loading ? (
          [0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3 px-2 py-2">
              <span className="flex-1">
                <Bone className="h-3.5 w-32" />
                <Bone className="mt-1.5 h-2.5 w-16" />
              </span>
              <Bone className="h-3 w-14" />
            </li>
          ))
        ) : !list?.items.length ? (
          <li className="px-2 py-2 text-sm text-muted">{empty}</li>
        ) : (
          list.items.map((o) => (
            <li key={o.id}>
              <Link to={`/rentouts/${o.id}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-background">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{o.customerName}</span>
                  <span className="text-xs text-muted">{o.id}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted">{note(o)}</span>
              </Link>
            </li>
          ))
        )}
      </ul>
      {all && count > (list?.items.length ?? 0) ? (
        <Link to={all} className="border-t border-line px-4 py-2 text-xs font-semibold text-primary hover:bg-background">
          See all {count} →
        </Link>
      ) : null}
    </div>
  );
}
