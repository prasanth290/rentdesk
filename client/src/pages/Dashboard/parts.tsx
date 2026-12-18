import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";

/* ======================================================================
   Period: a unit (day/week/month/year/all) plus an offset from "now"
   ====================================================================== */

export type PeriodUnit = "day" | "week" | "month" | "year" | "all";

const UNIT_OPTIONS: { value: PeriodUnit; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
  { value: "all", label: "All time" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const short = (d: Date) => `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]}`;

function bounds(unit: PeriodUnit, offset: number): [Date, Date] | null {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  switch (unit) {
    case "day":
      return [new Date(y, m, d + offset), new Date(y, m, d + offset)];
    case "week": {
      const start = new Date(y, m, d - now.getDay() + offset * 7);
      return [start, new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)];
    }
    case "month":
      return [new Date(y, m + offset, 1), new Date(y, m + offset + 1, 0)];
    case "year":
      return [new Date(y + offset, 0, 1), new Date(y + offset, 11, 31)];
    case "all":
      return null;
  }
}

function periodName(unit: PeriodUnit, offset: number, start: Date | undefined): string {
  if (unit === "all") return "All time";
  const names: Record<Exclude<PeriodUnit, "all">, [string, string]> = {
    day: ["Today", "Yesterday"],
    week: ["This week", "Last week"],
    month: ["This month", "Last month"],
    year: ["This year", "Last year"],
  };
  if (offset === 0) return names[unit][0];
  if (offset === -1) return names[unit][1];
  if (!start) return "";
  if (unit === "month") return `${MONTHS[start.getMonth()]} ${start.getFullYear()}`;
  if (unit === "year") return String(start.getFullYear());
  return unit === "day" ? short(start) : `Week of ${short(start)}`;
}

export interface Period {
  unit: PeriodUnit;
  offset: number;
  from?: string;
  to?: string;
  name: string;
  /** e.g. "01 Dec – 31 Dec 2026" */
  span: string;
  setUnit: (u: PeriodUnit) => void;
  shift: (by: number) => void;
}

export function usePeriod(initial: PeriodUnit = "month"): Period {
  const [unit, setUnitState] = useState<PeriodUnit>(initial);
  const [offset, setOffset] = useState(0);
  return useMemo(() => {
    const b = bounds(unit, offset);
    const [start, end] = b ?? [undefined, undefined];
    return {
      unit,
      offset,
      from: start && iso(start),
      to: end && iso(end),
      name: periodName(unit, offset, start),
      span: start && end ? `${short(start)} – ${short(end)} ${end.getFullYear()}` : "",
      setUnit: (u) => {
        setUnitState(u);
        setOffset(0);
      },
      shift: (by) => setOffset((o) => o + by),
    };
  }, [unit, offset]);
}

/* ======================================================================
   Small controls
   ====================================================================== */

/** Outlined control with a floating label, like the reference UI's fields. */
export function Field({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div className={clsx("relative flex h-10 items-center rounded-lg border border-slate-300 bg-surface", className)}>
      {label ? <span className="absolute -top-2 left-2.5 bg-surface px-1 text-[11px] leading-none text-muted">{label}</span> : null}
      {children}
    </div>
  );
}

const CalendarIcon = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
);

function Arrow({ dir, onClick, disabled }: { dir: "prev" | "next"; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={dir === "prev" ? "Previous period" : "Next period"}
      onClick={onClick}
      disabled={disabled}
      className="rounded p-1 text-ink hover:bg-background disabled:text-slate-300 disabled:hover:bg-transparent"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d={dir === "prev" ? "M15 18l-6-6 6-6" : "M9 6l6 6-6 6"} />
      </svg>
    </button>
  );
}

export function PeriodPicker({ period, prefix, className }: { period: Period; prefix?: string; className?: string }) {
  const isAll = period.unit === "all";
  return (
    <Field label="Period" className={clsx("gap-1 pl-2.5 pr-1", className)}>
      <span className="text-slate-600">{CalendarIcon}</span>
      <label className="relative flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 pl-1 text-sm">
        {prefix ? <span className="whitespace-nowrap text-ink">{prefix} ·</span> : null}
        <span className="whitespace-nowrap font-semibold text-ink">{period.name}</span>
        {period.span && period.offset >= -1 && period.offset <= 0 ? (
          <span className="truncate text-xs text-muted">{period.span}</span>
        ) : null}
        <select
          aria-label="Period length"
          value={period.unit}
          onChange={(e) => period.setUnit(e.target.value as PeriodUnit)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {UNIT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg className="ml-auto shrink-0 text-slate-500" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </label>
      <Arrow dir="prev" onClick={() => period.shift(-1)} disabled={isAll} />
      <Arrow dir="next" onClick={() => period.shift(1)} disabled={isAll || period.offset >= 0} />
    </Field>
  );
}

export function SelectField({
  label,
  placeholder,
  value,
  onChange,
  options,
  className,
}: {
  label?: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <Field label={value ? label : undefined} className={className}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clsx("h-full w-full cursor-pointer rounded-lg bg-transparent px-2.5 text-sm outline-none", value ? "text-ink" : "text-muted")}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={clsx(
            "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
            value === o.value ? "bg-surface text-ink shadow-sm" : "text-slate-500 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- chart type toggle ---------- */

export type ChartKind = "bar" | "line" | "area" | "hbar" | "donut";

const CHART_ICONS: Record<ChartKind, ReactNode> = {
  bar: <path d="M5 20V10M10 20V4M15 20v-8M20 20v-5" />,
  line: <path d="m3 17 5-6 4 3 8-9" />,
  area: <path d="M3 20V14l5-5 4 3 8-7v15Z" fill="currentColor" fillOpacity="0.25" />,
  hbar: <path d="M4 5h10M4 10h16M4 15h7M4 20h12" />,
  donut: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
};
const CHART_LABEL: Record<ChartKind, string> = { bar: "Bar chart", line: "Line chart", area: "Area chart", hbar: "Horizontal bars", donut: "Donut chart" };

export function ChartToggle({ value, onChange, kinds }: { value: ChartKind; onChange: (k: ChartKind) => void; kinds: ChartKind[] }) {
  return (
    <div className="inline-flex gap-1">
      {kinds.map((k) => (
        <button
          key={k}
          type="button"
          title={CHART_LABEL[k]}
          aria-label={CHART_LABEL[k]}
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={clsx(
            "rounded-md border p-1.5 transition-colors",
            value === k ? "border-slate-300 bg-slate-100 text-ink" : "border-line text-slate-500 hover:text-ink",
          )}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {CHART_ICONS[k]}
          </svg>
        </button>
      ))}
    </div>
  );
}

/* ======================================================================
   Cards
   ====================================================================== */

export function ReportCard({
  title,
  controls,
  footnote,
  children,
  className,
}: {
  title: string;
  controls?: ReactNode;
  footnote?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section className={clsx("rounded-xl border border-line bg-surface", className)}>
      <header className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3", open && "border-b border-line")}>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">{controls}</div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
          aria-expanded={open}
          className="rounded-md p-1.5 text-ink hover:bg-background"
        >
          <svg className={clsx("transition-transform", !open && "rotate-180")} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="m6 15 6-6 6 6" />
          </svg>
        </button>
        {open && footnote ? <p className="w-full text-right text-xs text-muted">{footnote}</p> : null}
      </header>
      {open ? children : null}
    </section>
  );
}

export function StatTile({ label, value, extra, className }: { label: ReactNode; value: ReactNode; extra?: ReactNode; className?: string }) {
  return (
    <div className={clsx("rounded-lg border border-line px-3 py-2.5", className)}>
      <p className="flex items-center gap-1 text-xs text-slate-600">{label}</p>
      <p className="num mt-0.5 text-lg font-bold text-ink">{value}</p>
      {extra ? <p className="text-[11px] text-muted">{extra}</p> : null}
    </div>
  );
}

export function EmptyChart({ text = "No data available", className }: { text?: string; className?: string }) {
  return (
    <div className={clsx("flex flex-col items-center justify-center gap-2 text-sm text-muted", className)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M8 16v-4M12 16V8M16 16v-6" />
      </svg>
      {text}
    </div>
  );
}

export function Loading({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-lg bg-slate-100", className)} />;
}

/* ======================================================================
   Number formatting
   ====================================================================== */

/** ₹ with Indian grouping and 2 decimals, e.g. ₹1,67,721.00 */
export function rupees(n: number): string {
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Compact axis label: ₹316, ₹1.0L, ₹2.5Cr */
export function rupeesCompact(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `₹${sign}${(a / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `₹${sign}${(a / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `₹${sign}${(a / 1e3).toFixed(1)}K`;
  return `₹${sign}${Math.round(a)}`;
}

/** YYYY-MM-DD → DD.MM.YYYY */
export function dotDate(isoDay: string): string {
  const [y, m, d] = isoDay.split("-");
  return `${d}.${m}.${y}`;
}

export function pct(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0;
}

/** Charts animate unless the user asked the OS for reduced motion. */
export function useChartAnimation(): boolean {
  return useMemo(() => !(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches), []);
}
