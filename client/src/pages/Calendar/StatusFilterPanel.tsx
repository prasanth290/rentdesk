import { chipClass } from "../../components/ChipGroup.js";
import { BOOKING_STATUSES, STATUS_COLORS, type BookingStatus } from "@aeoncare/shared";
import { useCalendarStore } from "../../state/calendarStore.js";

/** One-tap status sets, so the common views need no ticking. */
export const CALENDAR_QUICK: { label: string; statuses: readonly BookingStatus[] }[] = [
  { label: "All", statuses: BOOKING_STATUSES },
  { label: "Active", statuses: BOOKING_STATUSES.filter((s) => !["Completed", "Cancelled", "Pending Cancel"].includes(s)) },
  { label: "Booked", statuses: ["Upcoming", "Postponed"] },
  { label: "Out now", statuses: ["Delivered", "Partially delivered", "Ongoing", "Overdue"] },
  { label: "Overdue", statuses: ["Overdue"] },
];

export function QuickStatusChips() {
  const { statuses, setStatuses } = useCalendarStore();
  const same = (a: readonly BookingStatus[]) => a.length === statuses.length && a.every((s) => statuses.includes(s));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CALENDAR_QUICK.map((q) => {
        const on = same(q.statuses);
        return (
          <button
            key={q.label}
            type="button"
            aria-pressed={on}
            onClick={() => setStatuses([...q.statuses])}
            className={chipClass(on)}
          >
            {q.label}
          </button>
        );
      })}
    </div>
  );
}

export function StatusFilterPanel() {
  const { statuses, toggleStatus, setAllStatuses } = useCalendarStore();
  const allSelected = statuses.length === BOOKING_STATUSES.length;

  return (
    <div className="flex flex-col gap-0.5">
      <h3 className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-600">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        Status filter
      </h3>
      <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-ink hover:bg-background">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={allSelected} onChange={(e) => setAllStatuses(e.target.checked)} />
        View all
      </label>
      <div className="my-1 border-t border-line" />
      {BOOKING_STATUSES.map((status) => {
        const on = statuses.includes(status);
        const color = STATUS_COLORS[status];
        // Quiet rows: a checkbox and the status colour as a small dot, not a solid coloured block.
        return (
          <label key={status} className="flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-ink hover:bg-background">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={on} onChange={() => toggleStatus(status)} />
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
            <span className={on ? "" : "text-muted"}>{status}</span>
          </label>
        );
      })}
    </div>
  );
}
