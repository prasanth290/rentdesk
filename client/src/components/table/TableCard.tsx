import { useEffect, useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";

const PAGE_SIZES = [10, 25, 50, 100];

export interface Pagination<T> {
  pageItems: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  showTotal: boolean;
  toggleShowTotal: () => void;
}

/** Client-side paging for a list that is already loaded. */
export function usePagination<T>(items: T[], initialPageSize = 25): Pagination<T> {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [showTotal, setShowTotal] = useState(true);

  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // Filters can shrink the list below the current page.
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const pageItems = useMemo(() => items.slice((page - 1) * pageSize, page * pageSize), [items, page, pageSize]);

  return {
    pageItems,
    total,
    page,
    pageSize,
    pageCount,
    setPage,
    setPageSize: (size) => {
      setPageSize(size);
      setPage(1);
    },
    showTotal,
    toggleShowTotal: () => setShowTotal((v) => !v),
  };
}

/**
 * The white card every list table sits in: a scrollable table area and the
 * footer with "Show total", items per page and page arrows.
 */
export function TableCard<T>({
  pagination,
  hasTotals = false,
  children,
  className,
}: {
  pagination: Pagination<T>;
  /** Show the "Show total" toggle (the table renders its totals row when pagination.showTotal is on). */
  hasTotals?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { page, pageSize, pageCount, total, setPage, setPageSize, showTotal, toggleShowTotal } = pagination;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className={clsx("mx-3 mb-3 mt-3 overflow-hidden rounded-xl border border-line bg-surface", className)}>
      <div className="overflow-x-auto">{children}</div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5 text-sm">
        {hasTotals ? (
          <button
            type="button"
            onClick={toggleShowTotal}
            className="flex items-center gap-1.5 rounded-md px-1.5 py-1 font-semibold text-ink hover:bg-background"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M3 10h18M9 10v10" />
            </svg>
            {showTotal ? "Hide total" : "Show total"}
          </button>
        ) : null}

        <div className="ml-auto flex items-center gap-2 text-muted">
          <span className="hidden sm:inline">Items per page :</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="rounded-md border border-line bg-surface px-2 py-1 text-sm text-ink"
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="num min-w-[64px] text-center text-ink">
            {from} - {to}
            {total > to || page > 1 ? <span className="text-muted"> of {total}</span> : null}
          </span>
          <PageButton label="First page" disabled={page <= 1} onClick={() => setPage(1)} d="M17 18l-6-6 6-6M11 18l-6-6 6-6" />
          <PageButton label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} d="M15 18l-6-6 6-6" />
          <PageButton label="Next page" disabled={page >= pageCount} onClick={() => setPage(page + 1)} d="M9 6l6 6-6 6" />
          <PageButton label="Last page" disabled={page >= pageCount} onClick={() => setPage(pageCount)} d="M7 6l6 6-6 6M13 6l6 6-6 6" />
        </div>
      </div>
    </div>
  );
}

function PageButton({ label, disabled, onClick, d }: { label: string; disabled: boolean; onClick: () => void; d: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-md p-1 text-ink hover:bg-background disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d={d} />
      </svg>
    </button>
  );
}
