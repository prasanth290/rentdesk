import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { formatCentsINR } from "@aeoncare/shared";
import { useCategories } from "../../hooks/useAssets.js";
import { useInventorySummary, useStockOverview, type StockOverviewFilters } from "../../hooks/useInventory.js";

function SummaryCard({ label, value, tone }: { label: string; value: string; tone?: "amber" | "coral" }) {
  const toneClass = tone === "coral" ? "text-coral" : tone === "amber" ? "text-amber" : "text-ink";
  return (
    <div className="rounded-xl border border-black/5 bg-surface p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={`num mt-1 text-xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

export function StockOverviewTab({ branchId }: { branchId: number | undefined }) {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const { data: categories = [] } = useCategories();
  const { data: summary } = useInventorySummary(branchId);

  const filters: StockOverviewFilters = { branchId, categoryId, q: q || undefined, lowStock: lowStockOnly || undefined };
  const { data: rows = [], isLoading } = useStockOverview(filters);
  const pg = usePagination(rows);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 px-6 pt-4 sm:grid-cols-3 lg:grid-cols-6">
        <SummaryCard label="Total stock value" value={summary ? formatCentsINR(summary.totalStockValueCents) : "—"} />
        <SummaryCard label="Low stock items" value={summary ? String(summary.lowStockItems) : "—"} tone="amber" />
        <SummaryCard label="Out of stock" value={summary ? String(summary.outOfStock) : "—"} tone="coral" />
        <SummaryCard label="Damaged / repair" value={summary ? String(summary.damagedRepair) : "—"} tone="amber" />
        <SummaryCard label="In transit" value={summary ? String(summary.inTransit) : "—"} />
        <SummaryCard label="Pending returns" value={summary ? String(summary.pendingReturns) : "—"} />
      </div>

      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input
          type="search"
          placeholder="Search assets..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
        />
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={categoryId ?? ""}
          onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setLowStockOnly((v) => !v)}
          className={`rounded-lg border px-3 py-2 text-sm font-medium ${
            lowStockOnly ? "border-amber bg-amber/10 text-amber" : "border-black/10 text-ink hover:bg-background"
          }`}
        >
          LOW STOCK
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading stock…</p>
      ) : rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No assets match the current filters.</p>
      ) : (
        <TableCard pagination={pg}>
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Asset</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Branch</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Total qty</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Available</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Out on rent</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Upcoming</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">In repair</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Low stock</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Waitlist</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((r) => (
                <tr key={`${r.assetId}-${r.branchId}`} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{r.assetName}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{r.branchName}</td>
                  <td className="num border-b border-line px-3 py-2.5">{r.totalQty}</td>
                  <td className={`num border-b border-line px-3 py-2.5 font-medium ${r.availableQty <= 0 ? "text-coral" : "text-sage"}`}>
                    {r.availableQty}
                  </td>
                  <td className="num border-b border-line px-3 py-2.5 text-muted">{r.outOnRentQty}</td>
                  <td className="num border-b border-line px-3 py-2.5 text-muted">{r.upcomingQty}</td>
                  <td className="num border-b border-line px-3 py-2.5 text-muted">{r.inRepairQty}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    {r.isLowStock ? <span className="font-medium text-amber">Low</span> : <span className="text-muted">—</span>}
                  </td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{r.waitlist || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
    </>
  );
}
