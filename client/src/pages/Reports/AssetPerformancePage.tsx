import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { differenceInCalendarDays, format, subDays } from "date-fns";
import { formatCentsINR, type AssetHealth, type AssetPerformanceRowDTO } from "@aeoncare/shared";
import { Dropdown } from "../../components/Dropdown.js";
import { FloatInput } from "../../components/form/Float.js";
import { downloadCsv } from "../../components/table/RowActions.js";
import { useBranch } from "../../state/branchStore.js";
import { useAssetPerformance } from "../../hooks/useReportsV2.js";
import { DateRangeFilter, Sparkline, SummaryCard, type Range } from "./ReportParts.js";

const HEALTH: Record<AssetHealth, { color: string; hint: string }> = {
  "Over-used": { color: "#8E44AD", hint: "Out more than 85% of the time — consider buying more units" },
  Healthy: { color: "#2FB344", hint: "Out 40–85% of the time" },
  "Low use": { color: "#E2A33D", hint: "Out less than 40% of the time" },
  Idle: { color: "#94A3B8", hint: "Not rented at all in this period" },
};

type SortKey = "name" | "status" | "units" | "utilisation" | "revenueCents" | "revenuePerUnitCents" | "lastRented";
const STATUS_ORDER: Record<AssetHealth, number> = { "Over-used": 0, Healthy: 1, "Low use": 2, Idle: 3 };

const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const money = (c: number) => formatCentsINR(c);

function lastRentedText(s: string | null) {
  if (!s) return "Never";
  const days = differenceInCalendarDays(new Date(), new Date(`${s}T00:00:00`));
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

export function AssetPerformancePage() {
  const { selectedBranchId } = useBranch();
  const [range, setRange] = useState<Range>(() => ({ from: ymd(subDays(new Date(), 29)), to: ymd(new Date()) }));
  const [q, setQ] = useState("");
  const [health, setHealth] = useState<AssetHealth | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "revenueCents", dir: -1 });
  const { data, isLoading, error } = useAssetPerformance({ ...range, branchId: selectedBranchId });

  const rows = useMemo(() => {
    let r = data?.rows ?? [];
    if (health) r = r.filter((x) => x.status === health);
    if (q.trim()) r = r.filter((x) => `${x.name} ${x.categoryName ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
    const val = (x: AssetPerformanceRowDTO): string | number =>
      sort.key === "name" ? x.name.toLowerCase() : sort.key === "status" ? STATUS_ORDER[x.status] : sort.key === "lastRented" ? (x.lastRented ?? "") : x[sort.key];
    return [...r].sort((a, b) => (val(a) < val(b) ? -sort.dir : val(a) > val(b) ? sort.dir : 0));
  }, [data, q, health, sort]);

  const counts = useMemo(() => {
    const c: Record<AssetHealth, number> = { "Over-used": 0, Healthy: 0, "Low use": 0, Idle: 0 };
    for (const r of data?.rows ?? []) c[r.status] += 1;
    return c;
  }, [data]);

  const top = (data?.rows ?? []).filter((r) => r.revenueCents > 0).slice(0, 10);
  const topTotal = data?.totals.revenueCents ?? 0;
  const restCount = (data?.rows.filter((r) => r.revenueCents > 0).length ?? 0) - top.length;
  const restRevenue = topTotal - top.reduce((s, r) => s + r.revenueCents, 0);

  function Head({ k, children, right }: { k: SortKey; children: React.ReactNode; right?: boolean }) {
    const active = sort.key === k;
    return (
      <th className={clsx("whitespace-nowrap px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600", right && "text-right")} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => setSort({ key: k, dir: active ? (sort.dir === 1 ? -1 : 1) : k === "name" ? 1 : -1 })} className="inline-flex items-center gap-1 uppercase hover:text-ink">
          {children}
          <span className={clsx("text-[9px]", active ? "text-primary" : "text-slate-300")}>{active && sort.dir === 1 ? "▲" : "▼"}</span>
        </button>
      </th>
    );
  }

  return (
    <div className="mx-3 mt-3 flex flex-col gap-3 pb-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-5 py-4">
        <div>
          <h1 className="text-xl font-bold text-ink">Asset performance</h1>
          <p className="text-sm text-muted">Which equipment earns its keep, and which sits on the shelf.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Dropdown
            align="right"
            panelClassName="w-72 p-3"
            trigger={() => (
              <span className="num flex cursor-pointer items-center gap-2 rounded-full border border-slate-300 px-3 py-1.5 text-sm text-ink hover:bg-background">
                📅 {format(new Date(`${range.from}T00:00:00`), "dd.MM.yyyy")} – {format(new Date(`${range.to}T00:00:00`), "dd.MM.yyyy")} ▾
              </span>
            )}
          >
            <DateRangeFilter value={range} onChange={setRange} />
          </Dropdown>
          <button
            type="button"
            disabled={!data}
            onClick={() =>
              data &&
              downloadCsv(`asset-performance-${range.from}-to-${range.to}.csv`, [
                ["Asset", "Category", "Status", "Units", "Rentals", "Booked unit-days", "Utilisation %", "Revenue", "Revenue per unit", "Last rented"],
                ...data.rows.map((r) => [r.name, r.categoryName ?? "", r.status, r.units, r.rentals, r.bookedUnitDays, (r.utilisation * 100).toFixed(1), (r.revenueCents / 100).toFixed(2), (r.revenuePerUnitCents / 100).toFixed(2), r.lastRented ?? ""]),
              ])
            }
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background"
          >
            Export CSV
          </button>
        </div>
      </div>

      {error ? <p className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{(error as Error).message}</p> : null}
      {isLoading || !data ? (
        !error ? <p className="p-8 text-center text-sm text-muted">Crunching rental history…</p> : null
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <SummaryCard label="Fleet" value={`${data.totals.units} units`} sub={`${data.rows.length} assets · ${data.days} days`} />
            <SummaryCard label="Average utilisation" value={`${(data.totals.utilisation * 100).toFixed(1)}%`} sub="Share of unit-days out on rent" />
            <SummaryCard label="Rental revenue" tone="green" value={money(data.totals.revenueCents)} sub="Rent earned on days inside the period" />
            <SummaryCard label="Idle assets" tone={counts.Idle ? "amber" : undefined} value={counts.Idle} sub="Not rented at all in this period" />
          </div>

          <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
            <section className="rounded-xl border border-line bg-surface p-4">
              <h2 className="mb-2 text-sm font-bold text-ink">Top {top.length} by revenue</h2>
              {top.length === 0 ? (
                <p className="text-sm text-muted">No rental revenue in this period.</p>
              ) : (
                <table className="w-full text-sm">
                  <tbody>
                    {top.map((r, i) => (
                      <tr key={r.assetId} className="border-b border-line last:border-0">
                        <td className="w-6 py-1.5 text-xs text-muted">{i + 1}</td>
                        <td className="max-w-[260px] truncate py-1.5 font-medium text-ink" title={r.name}>
                          {r.name}
                        </td>
                        <td className="num py-1.5 text-right text-slate-600">{r.units}</td>
                        <td className="num w-16 py-1.5 text-right text-slate-600">{(r.utilisation * 100).toFixed(0)}%</td>
                        <td className="num w-28 py-1.5 text-right font-bold text-ink">{money(r.revenueCents)}</td>
                        <td className="num w-14 py-1.5 text-right text-xs text-muted">{topTotal ? Math.round((r.revenueCents / topTotal) * 100) : 0}%</td>
                      </tr>
                    ))}
                    {restCount > 0 ? (
                      <tr>
                        <td />
                        <td className="py-1.5 text-muted">Other {restCount} assets</td>
                        <td colSpan={2} />
                        <td className="num py-1.5 text-right text-muted">{money(restRevenue)}</td>
                        <td className="num py-1.5 text-right text-xs text-muted">{topTotal ? Math.round((restRevenue / topTotal) * 100) : 0}%</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              )}
            </section>
            <section className="rounded-xl border border-line bg-surface p-4">
              <h2 className="mb-3 text-sm font-bold text-ink">Health</h2>
              <div className="flex flex-col gap-2">
                {(Object.keys(HEALTH) as AssetHealth[]).map((h) => (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={health === h}
                    onClick={() => setHealth(health === h ? null : h)}
                    className={clsx("flex items-center gap-3 rounded-lg border px-3 py-2 text-left", health === h ? "border-primary bg-primary-soft" : "border-line hover:bg-background")}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: HEALTH[h].color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{h}</span>
                      <span className="block text-xs text-muted">{HEALTH[h].hint}</span>
                    </span>
                    <span className="num text-lg font-bold text-ink">{counts[h]}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <FloatInput label="Search assets" type="search" className="w-full sm:w-72" value={q} onChange={(e) => setQ(e.target.value)} />
              {health ? (
                <button type="button" onClick={() => setHealth(null)} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                  {health} ×
                </button>
              ) : null}
              <span className="ml-auto text-xs text-muted">{rows.length} assets</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-tablehead">
                  <tr className="text-left">
                    <Head k="name">Asset</Head>
                    <Head k="status">Status</Head>
                    <Head k="units" right>
                      Units
                    </Head>
                    <Head k="utilisation" right>
                      Utilisation
                    </Head>
                    <Head k="revenueCents" right>
                      Revenue
                    </Head>
                    <Head k="revenuePerUnitCents" right>
                      Revenue per unit
                    </Head>
                    <th className="px-3 py-2.5 text-center text-xs font-bold uppercase tracking-wide text-slate-600">Trend</th>
                    <Head k="lastRented" right>
                      Last rented
                    </Head>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.assetId} className="border-t border-line hover:bg-slate-50">
                      <td className="max-w-[340px] truncate px-3 py-2.5">
                        <Link to={`/assets/${r.assetId}/edit`} className="font-medium text-ink hover:text-primary hover:underline" title={r.name}>
                          {r.name}
                        </Link>
                        {r.categoryName ? <span className="block text-[11px] text-muted">{r.categoryName}</span> : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-sm text-ink" title={HEALTH[r.status].hint}>
                          <span className="h-2 w-2 rounded-full" style={{ background: HEALTH[r.status].color }} />
                          {r.status}
                        </span>
                      </td>
                      <td className="num px-3 py-2.5 text-right">{r.units}</td>
                      <td className="num px-3 py-2.5 text-right">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ background: HEALTH[r.status].color }} />
                          {(r.utilisation * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="num px-3 py-2.5 text-right font-semibold text-ink">{money(r.revenueCents)}</td>
                      <td className="num px-3 py-2.5 text-right text-slate-700">{money(r.revenuePerUnitCents)}</td>
                      <td className="px-3 py-2.5 text-center">
                        <Sparkline values={r.trend} />
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">{lastRentedText(r.lastRented)}</td>
                    </tr>
                  ))}
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-sm text-muted">
                        No assets match.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
          <p className="text-xs text-muted">
            Utilisation = unit-days out on rent ÷ (units × {data.days} days). Units are the stock on hand, or the most units ever out at once if that's higher. Cancelled and draft rentouts and quotations are excluded.
          </p>
        </>
      )}
    </div>
  );
}
