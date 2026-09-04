import { formatINR } from "@aeoncare/shared";
import type { DashboardSummaryDTO, KpiTrendDTO } from "@aeoncare/shared";

function TrendArrow({ direction }: { direction: KpiTrendDTO["direction"] }) {
  if (direction === "up") return <span className="text-sage">▲</span>;
  if (direction === "down") return <span className="text-coral">▼</span>;
  return <span className="text-muted">–</span>;
}

function KpiCard({ label, trend, format }: { label: string; trend: KpiTrendDTO; format?: (n: number) => string }) {
  const fmt = format ?? ((n: number) => n.toLocaleString("en-IN"));
  return (
    <div className="rounded-xl border border-black/5 bg-surface p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <p className="num text-2xl font-semibold text-ink">{fmt(trend.value)}</p>
        <span className="flex items-center gap-1 text-xs font-medium">
          <TrendArrow direction={trend.direction} />
          <span className="num text-muted">vs {fmt(trend.previousValue)}</span>
        </span>
      </div>
    </div>
  );
}

export function KpiRow({ summary }: { summary: DashboardSummaryDTO }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard label="Customers" trend={summary.customers} />
      <KpiCard label="Active rentouts" trend={summary.activeRentouts} />
      <KpiCard label="Open quotations" trend={summary.openQuotations} />
      <KpiCard label="Revenue MTD" trend={summary.revenueMtd} format={formatINR} />
    </div>
  );
}
