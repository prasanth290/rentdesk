import clsx from "clsx";
import { endOfMonth, endOfQuarter, endOfWeek, endOfYear, format, setQuarter, startOfMonth, startOfQuarter, startOfWeek, startOfYear, subMonths } from "date-fns";
import type { ReactNode } from "react";

export interface Range {
  from: string;
  to: string;
}

const ymd = (d: Date) => format(d, "yyyy-MM-dd");

/** Presets the reports share. Quarters follow the calendar year shown in `year`. */
export function presetRange(id: string, year = new Date().getFullYear()): Range {
  const now = new Date();
  switch (id) {
    case "today":
      return { from: ymd(now), to: ymd(now) };
    case "week":
      return { from: ymd(startOfWeek(now)), to: ymd(endOfWeek(now)) };
    case "month":
      return { from: ymd(startOfMonth(now)), to: ymd(endOfMonth(now)) };
    case "last-month": {
      const m = subMonths(now, 1);
      return { from: ymd(startOfMonth(m)), to: ymd(endOfMonth(m)) };
    }
    case "Q1":
    case "Q2":
    case "Q3":
    case "Q4": {
      const q = setQuarter(new Date(year, 0, 1), Number(id[1]));
      return { from: ymd(startOfQuarter(q)), to: ymd(endOfQuarter(q)) };
    }
    case "year": {
      const y = new Date(year, 0, 1);
      return { from: ymd(startOfYear(y)), to: ymd(endOfYear(y)) };
    }
    default:
      return { from: ymd(startOfMonth(now)), to: ymd(endOfMonth(now)) };
  }
}

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "last-month", label: "Last month" },
];

/** Which preset (if any) a range matches, for highlighting. */
function matchPreset(r: Range, year: number): string | null {
  for (const id of ["today", "week", "month", "last-month", "Q1", "Q2", "Q3", "Q4", "year"]) {
    const p = presetRange(id, year);
    if (p.from === r.from && p.to === r.to) return id;
  }
  return null;
}

export function DateRangeFilter({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const year = Number(value.from.slice(0, 4)) || new Date().getFullYear();
  const active = matchPreset(value, year);
  const chip = (id: string, label: string, y = year) => (
    <button
      key={id}
      type="button"
      onClick={() => onChange(presetRange(id, y))}
      className={clsx("rounded-md px-2 py-1.5 text-xs font-semibold transition-colors", active === id ? "bg-primary text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200")}
    >
      {label}
    </button>
  );
  const thisYear = new Date().getFullYear();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Date range</p>
      <div className="grid grid-cols-2 gap-1.5">{PRESETS.map((p) => chip(p.id, p.label))}</div>
      <div className="grid grid-cols-4 gap-1.5">{["Q1", "Q2", "Q3", "Q4"].map((q) => chip(q, q))}</div>
      <div className="flex items-center gap-1.5">
        <select
          aria-label="Year"
          value={year}
          onChange={(e) => onChange(presetRange(active?.startsWith("Q") ? active : "year", Number(e.target.value)))}
          className="h-8 flex-1 rounded-md border border-line bg-surface px-2 text-xs font-semibold"
        >
          {Array.from({ length: 6 }, (_, i) => thisYear + 1 - i).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        {chip("year", "Whole year")}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <label className="flex flex-col gap-0.5 text-[11px] text-muted">
          From
          <input type="date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} className="h-8 rounded-md border border-line px-1.5 text-xs text-ink" />
        </label>
        <label className="flex flex-col gap-0.5 text-[11px] text-muted">
          To
          <input type="date" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} className="h-8 rounded-md border border-line px-1.5 text-xs text-ink" />
        </label>
      </div>
    </div>
  );
}

export function SummaryCard({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "green" | "red" | "amber" }) {
  return (
    <div
      className={clsx(
        "rounded-xl border bg-surface px-4 py-3",
        tone === "amber" ? "border-[#F4C77B] bg-[#FFF9EC]" : "border-line",
      )}
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={clsx("num mt-1 text-xl font-bold", tone === "green" ? "text-[#1F8A3A]" : tone === "red" ? "text-coral" : tone === "amber" ? "text-[#B7791F]" : "text-ink")}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-muted">{sub}</p> : null}
    </div>
  );
}

export function Sparkline({ values, color = "#1E4882" }: { values: number[]; color?: string }) {
  const w = 64;
  const h = 18;
  if (!values.length) return null;
  const step = w / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 1 - v * (h - 2)).toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="inline-block">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export const rangeLabel = (r: Range) => `${format(new Date(`${r.from}T00:00:00`), "dd.MM.yyyy")} → ${format(new Date(`${r.to}T00:00:00`), "dd.MM.yyyy")}`;
