import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import type { AssetDTO } from "@aeoncare/shared";
import { formatCentsINR, formatDDMMYYYY } from "@aeoncare/shared";
import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { ActionButton, DeleteIcon, EditIcon, actionLinkClass } from "../../components/table/RowActions.js";
import { AvailabilityBadge } from "./AvailabilityBadge.js";

export function priceFor(asset: AssetDTO, method: string): number | undefined {
  return asset.calculationMethods.find((m) => m.method === method)?.priceWithGstCents;
}

/** Estimated revenue = day price × number of rentals (the API has no per-asset revenue yet). */
export function revenueFor(asset: AssetDTO): number {
  return (priceFor(asset, "Day") ?? priceFor(asset, "Month") ?? 0) * (asset.totalRentals ?? 0);
}

type SortKey = "name" | "purchasePrice" | "purchaseDate" | "Day" | "Hour" | "Month" | "Flat" | "available" | "revenue";

const th = "whitespace-nowrap border-b border-line bg-tablehead px-3 py-3";
const td = "whitespace-nowrap border-b border-line px-3 py-2";

function Price({ cents }: { cents: number | undefined }) {
  return cents ? <span className="font-bold text-ink">{formatCentsINR(cents)}</span> : <span className="text-slate-300">—</span>;
}

export function AssetTable({
  assets,
  showRevenue,
  selected,
  onSelect,
  onDelete,
}: {
  assets: AssetDTO[];
  showRevenue: boolean;
  selected: Set<number>;
  onSelect: (ids: Set<number>) => void;
  onDelete: (asset: AssetDTO) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const sorted = useMemo(() => {
    const val = (a: AssetDTO): string | number => {
      switch (sort.key) {
        case "name":
          return a.name.toLowerCase();
        case "purchasePrice":
          return a.purchasePriceCents ?? -1;
        case "purchaseDate":
          return a.purchaseDate ?? "";
        case "available":
          return a.availableQuantity;
        case "revenue":
          return revenueFor(a);
        default:
          return priceFor(a, sort.key) ?? -1;
      }
    };
    return [...assets].sort((a, b) => (val(a) < val(b) ? -sort.dir : val(a) > val(b) ? sort.dir : 0));
  }, [assets, sort]);
  const pg = usePagination(sorted);
  // Only the price columns some asset actually uses (most businesses price by the day only).
  const METHOD_LABEL = { Day: "Day price", Hour: "Hour price", Month: "Month price", Flat: "Flat rate" } as const;
  const usedMethods = (["Day", "Hour", "Month", "Flat"] as const).filter((m) => assets.some((a) => priceFor(a, m)));
  const methodCols = usedMethods.length ? usedMethods : (["Day"] as const);

  const allOnPage = pg.pageItems.length > 0 && pg.pageItems.every((a) => selected.has(a.id));
  function toggle(id: number) {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    onSelect(next);
  }
  function togglePage() {
    const next = new Set(selected);
    pg.pageItems.forEach((a) => (allOnPage ? next.delete(a.id) : next.add(a.id)));
    onSelect(next);
  }

  function Head({ k, children, right }: { k: SortKey; children: React.ReactNode; right?: boolean }) {
    const active = sort.key === k;
    return (
      <th className={clsx(th, right && "text-right")} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => setSort({ key: k, dir: active ? (sort.dir === 1 ? -1 : 1) : 1 })} className="inline-flex items-center gap-1 hover:text-ink">
          {children}
          <span className={clsx("text-[10px]", active ? "text-primary" : "text-transparent")}>{sort.dir === 1 ? "▲" : "▼"}</span>
        </button>
      </th>
    );
  }

  const totals = {
    purchase: pg.pageItems.reduce((s, a) => s + (a.purchasePriceCents ?? 0), 0),
    available: pg.pageItems.reduce((s, a) => s + a.availableQuantity, 0),
    total: pg.pageItems.reduce((s, a) => s + a.totalQuantity, 0),
    revenue: pg.pageItems.reduce((s, a) => s + revenueFor(a), 0),
  };

  return (
    <TableCard pagination={pg} hasTotals>
      <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs font-semibold text-slate-600">
            <th className={`${th} w-10`}>
              <input type="checkbox" className="h-4 w-4 accent-primary" aria-label="Select all on this page" checked={allOnPage} onChange={togglePage} />
            </th>
            <th className={th}>Images</th>
            <Head k="name">Name</Head>
            <th className={`${th} text-center`}>Calculation method</th>
            <Head k="purchasePrice" right>
              Purchase price
            </Head>
            <Head k="purchaseDate">Purchase date</Head>
            {methodCols.map((m) => (
              <Head key={m} k={m} right>
                {METHOD_LABEL[m]}
              </Head>
            ))}
            <Head k="available">Available</Head>
            {showRevenue ? (
              <Head k="revenue" right>
                Revenue
              </Head>
            ) : null}
            <th className={`${th} sticky right-0 z-10 text-center shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)]`}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {pg.pageItems.map((asset) => (
            <tr key={asset.id} className={clsx("group", selected.has(asset.id) ? "bg-primary-soft/50" : "hover:bg-slate-50")}>
              <td className={td}>
                <input type="checkbox" className="h-4 w-4 accent-primary" aria-label={`Select ${asset.name}`} checked={selected.has(asset.id)} onChange={() => toggle(asset.id)} />
              </td>
              <td className={td}>
                {asset.images[0] ? (
                  <img src={asset.images[0].url} alt="" className="h-9 w-9 rounded-md object-cover" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-slate-400">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <path d="m3 16 5-5 4 4 3-3 6 6" />
                    </svg>
                  </span>
                )}
              </td>
              <td className={`${td} max-w-[300px] truncate`}>
                <Link to={`/assets/${asset.id}/edit`} className="font-semibold text-primary hover:underline" title={asset.name}>
                  {asset.name}
                </Link>
                {asset.categoryName ? <span className="block text-[11px] text-muted">{asset.categoryName}</span> : null}
              </td>
              <td className={`${td} text-center text-slate-700`}>{asset.calculationMethods.map((m) => m.method).join(", ") || "—"}</td>
              <td className={`${td} num text-right`}>{asset.purchasePriceCents ? <span className="font-bold text-ink">{formatCentsINR(asset.purchasePriceCents)}</span> : ""}</td>
              <td className={`${td} num text-slate-700`}>{asset.purchaseDate ? formatDDMMYYYY(asset.purchaseDate) : ""}</td>
              {methodCols.map((m) => (
                <td key={m} className={`${td} num text-right`}>
                  {asset.calculationMethods.length ? <Price cents={priceFor(asset, m)} /> : null}
                </td>
              ))}
              <td className={td}>
                {asset.noInventoryTracking ? <span className="text-xs text-muted">Not tracked</span> : <AvailabilityBadge available={asset.availableQuantity} total={asset.totalQuantity} />}
              </td>
              {showRevenue ? (
                <td className={`${td} num text-right font-bold text-ink`}>
                  {formatCentsINR(revenueFor(asset))}
                  <span className="block text-[11px] font-normal text-muted">{asset.totalRentals ?? 0} rentals</span>
                </td>
              ) : null}
              <td className={`${td} sticky right-0 bg-surface shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)] group-hover:bg-slate-50`}>
                <div className="flex justify-center gap-1.5">
                  <Link to={`/assets/${asset.id}/edit`} title="Edit asset" aria-label={`Edit ${asset.name}`} className={actionLinkClass()}>
                    <EditIcon />
                  </Link>
                  <ActionButton title={`Delete ${asset.name}`} tone="red" onClick={() => onDelete(asset)}>
                    <DeleteIcon />
                  </ActionButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
        {pg.showTotal ? (
          <tfoot className="font-bold text-ink">
            <tr>
              <td colSpan={4} className="border-t border-line bg-tablehead px-3 py-2.5">
                Page total
              </td>
              <td className="num border-t border-line bg-tablehead px-3 py-2.5 text-right">{totals.purchase ? formatCentsINR(totals.purchase) : "—"}</td>
              <td colSpan={1 + methodCols.length} className="border-t border-line bg-tablehead" />
              <td className="num border-t border-line bg-tablehead px-3 py-2.5">
                {totals.available} of {totals.total}
              </td>
              {showRevenue ? <td className="num border-t border-line bg-tablehead px-3 py-2.5 text-right">{formatCentsINR(totals.revenue)}</td> : null}
              <td className="sticky right-0 border-t border-line bg-tablehead" />
            </tr>
          </tfoot>
        ) : null}
      </table>
    </TableCard>
  );
}
