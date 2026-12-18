import { BOOKING_STATUSES, STATUS_COLORS } from "@aeoncare/shared";
import { useCalendarStore } from "../../state/calendarStore.js";

function CheckMark({ on, color }: { on: boolean; color: string }) {
  return (
    <span
      className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
      style={{ borderColor: on ? "#fff" : "#94A3B8", background: on ? "#fff" : "transparent" }}
      aria-hidden
    >
      {on ? (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round">
          <path d="m5 12 5 5 9-10" />
        </svg>
      ) : null}
    </span>
  );
}

export function StatusFilterPanel() {
  const { statuses, toggleStatus, setAllStatuses } = useCalendarStore();
  const allSelected = statuses.length === BOOKING_STATUSES.length;

  return (
    <div className="flex flex-col gap-1.5">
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
        return (
          <label
            key={status}
            className="flex cursor-pointer items-center gap-2.5 rounded-md border-l-4 px-3 py-1.5 text-sm transition-colors"
            style={{ borderColor: color, background: on ? color : `${color}26`, color: on ? "#fff" : "#1F2A37", fontWeight: on ? 600 : 400 }}
          >
            <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleStatus(status)} />
            <CheckMark on={on} color={color} />
            {status}
          </label>
        );
      })}
    </div>
  );
}
