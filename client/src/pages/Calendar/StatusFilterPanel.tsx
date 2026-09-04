import { BOOKING_STATUSES, STATUS_COLORS } from "@aeoncare/shared";
import { useCalendarStore } from "../../state/calendarStore.js";

export function StatusFilterPanel() {
  const { statuses, toggleStatus, setAllStatuses } = useCalendarStore();
  const allSelected = statuses.length === BOOKING_STATUSES.length;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-black/5 bg-surface p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Status</h3>
      <label className="flex items-center gap-2 text-sm font-medium text-ink">
        <input type="checkbox" checked={allSelected} onChange={(e) => setAllStatuses(e.target.checked)} />
        View all
      </label>
      <div className="mt-1 flex flex-col gap-1.5">
        {BOOKING_STATUSES.map((status) => (
          <label key={status} className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={statuses.includes(status)} onChange={() => toggleStatus(status)} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] }} aria-hidden />
            {status}
          </label>
        ))}
      </div>
    </div>
  );
}
