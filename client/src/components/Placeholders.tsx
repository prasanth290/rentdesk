import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** A grey bar that stands in for text while data loads. */
export function Bone({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded bg-slate-200/80 ${className}`} />;
}

/** Table-shaped placeholder: the page keeps its shape while the rows load. */
export function TableSkeleton({ rows = 6, cols = 6, label = "Loading" }: { rows?: number; cols?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="mx-3 mt-3 overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex gap-6 border-b border-line bg-tablehead px-4 py-3.5">
        {Array.from({ length: cols }, (_, i) => (
          <Bone key={i} className={`h-3 ${i === 1 ? "w-32" : "w-16"}`} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 border-b border-line px-4 py-3.5 last:border-b-0">
          {Array.from({ length: cols }, (_, i) => (
            <Bone key={i} className={`h-3.5 ${i === 1 ? "w-40" : i === 0 ? "w-16" : "w-20"} ${i > 3 ? "max-sm:hidden" : ""}`} />
          ))}
        </div>
      ))}
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/** Placeholder for a page of cards and fields (e.g. an order). */
export function PageSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="mx-3 mt-3 flex flex-col gap-3">
      <Bone className="h-11 w-full rounded-xl" />
      <Bone className="h-11 w-full rounded-xl" />
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => (
          <Bone key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/**
 * Shown when a list has nothing to show. With filters on, it offers to clear them;
 * with nothing at all yet, it explains the list and offers the first step.
 */
export function EmptyState({
  title,
  body,
  action,
  onClear,
  icon,
}: {
  title: string;
  body?: ReactNode;
  action?: { label: string; to: string };
  onClear?: () => void;
  icon?: ReactNode;
}) {
  return (
    <div className="mx-3 mt-3 flex flex-col items-center gap-2 rounded-xl border border-dashed border-line bg-surface px-6 py-10 text-center">
      <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary" aria-hidden>
        {icon ?? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
        )}
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {body ? <p className="max-w-md text-sm text-muted">{body}</p> : null}
      {onClear || action ? (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {onClear ? (
            <button type="button" onClick={onClear} className="rounded-lg border border-line px-3.5 py-1.5 text-sm font-semibold text-ink hover:bg-background">
              Clear filters
            </button>
          ) : null}
          {action ? (
            <Link to={action.to} className="rounded-lg bg-primary px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-primary-dark">
              {action.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
