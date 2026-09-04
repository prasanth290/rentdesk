import { useMemo } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { STATUS_COLORS } from "@aeoncare/shared";
import { useCalendarBookings } from "../../hooks/useCalendarBookings.js";
import { useBranch } from "../../state/branchStore.js";
import { useCalendarStore } from "../../state/calendarStore.js";
import { BookingTooltip } from "./BookingTooltip.js";

export function MonthView() {
  const { selectedBranchId } = useBranch();
  const { from, recordType, statuses, setRange } = useCalendarStore();

  const anchor = from ? new Date(from) : new Date();
  const monthStart = startOfMonth(anchor);
  const monthEnd = endOfMonth(anchor);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(monthEnd);
  const days = useMemo(() => eachDayOfInterval({ start: gridStart, end: gridEnd }), [gridStart, gridEnd]);

  const { data: bookings = [] } = useCalendarBookings({
    recordType,
    from: gridStart.toISOString(),
    to: gridEnd.toISOString(),
    status: statuses,
    branchId: selectedBranchId,
  });

  const byStartDate = useMemo(() => {
    const map = new Map<string, typeof bookings>();
    for (const b of bookings) {
      const key = new Date(b.rentFrom).toDateString();
      const list = map.get(key) ?? [];
      list.push(b);
      map.set(key, list);
    }
    return map;
  }, [bookings]);

  function goToMonth(date: Date) {
    setRange(startOfMonth(date).toISOString().slice(0, 10), endOfMonth(date).toISOString().slice(0, 10));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => goToMonth(subMonths(anchor, 1))} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm text-ink hover:bg-surface">
          ‹ Previous
        </button>
        <span className="text-sm font-medium text-ink">{format(anchor, "MMMM yyyy")}</span>
        <button type="button" onClick={() => goToMonth(addMonths(anchor, 1))} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm text-ink hover:bg-surface">
          Next ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-black/5 bg-black/5">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="bg-background px-2 py-1.5 text-center text-xs font-semibold uppercase tracking-wide text-muted">
            {d}
          </div>
        ))}
        {days.map((day) => {
          const inMonth = isSameMonth(day, anchor);
          const isToday = isSameDay(day, new Date());
          const dayBookings = byStartDate.get(day.toDateString()) ?? [];
          return (
            <div key={day.toISOString()} className={`min-h-[100px] bg-surface p-1.5 ${!inMonth ? "opacity-40" : ""}`}>
              <span className={`num text-xs ${isToday ? "font-semibold text-primary" : "text-muted"}`}>{format(day, "d")}</span>
              <div className="mt-1 flex flex-col gap-1">
                {dayBookings.map((b) => (
                  <BookingTooltip key={b.bookingId + b.assetId} booking={b}>
                    <div
                      className="truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
                      style={{ backgroundColor: STATUS_COLORS[b.status] }}
                    >
                      {b.bookingId}-{b.customerName.split(" ")[0].toUpperCase()}-{b.status}
                    </div>
                  </BookingTooltip>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
