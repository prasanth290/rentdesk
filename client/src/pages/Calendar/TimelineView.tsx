import { useMemo } from "react";
import { addDays, diffInDays, formatDDMMYYYY, maxDate, minDate, rangesOverlap, todayInKolkata } from "@aeoncare/shared";
import { useAssets } from "../../hooks/useAssets.js";
import { useCalendarBookings } from "../../hooks/useCalendarBookings.js";
import { useBranch } from "../../state/branchStore.js";
import { useCalendarStore } from "../../state/calendarStore.js";
import { TimelineBar } from "./TimelineBar.js";

const WINDOW_DAYS = 14;

export function TimelineView() {
  const { selectedBranchId } = useBranch();
  const { from, to, recordTypes, statuses, setRange } = useCalendarStore();

  const windowStart = useMemo(() => (from ? new Date(from) : addDays(todayInKolkata(), -3)), [from]);
  const windowEnd = useMemo(
    () => (to && to !== from ? new Date(to) : addDays(windowStart, WINDOW_DAYS - 1)),
    [to, from, windowStart],
  );
  const dayCount = diffInDays(windowEnd, windowStart) + 1;
  const days = useMemo(() => Array.from({ length: dayCount }, (_, i) => addDays(windowStart, i)), [windowStart, dayCount]);

  const { data: assets = [] } = useAssets({ branchId: selectedBranchId });
  const { data: bookings = [] } = useCalendarBookings({
    recordTypes,
    from: windowStart.toISOString(),
    to: windowEnd.toISOString(),
    status: statuses,
    branchId: selectedBranchId,
  });

  function shiftWindow(deltaDays: number) {
    const newStart = addDays(windowStart, deltaDays);
    const newEnd = addDays(newStart, WINDOW_DAYS - 1);
    setRange(newStart.toISOString().slice(0, 10), newEnd.toISOString().slice(0, 10));
  }

  const bookingsByAsset = useMemo(() => {
    const map = new Map<number, typeof bookings>();
    for (const b of bookings) {
      if (!rangesOverlap(new Date(b.rentFrom), new Date(b.rentTo), windowStart, windowEnd)) continue;
      const list = map.get(b.assetId) ?? [];
      list.push(b);
      map.set(b.assetId, list);
    }
    return map;
  }, [bookings, windowStart, windowEnd]);

  const gridTemplateColumns = `200px repeat(${dayCount}, minmax(44px, 1fr))`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shiftWindow(-WINDOW_DAYS)} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm text-ink hover:bg-surface">
          ‹ Previous
        </button>
        <span className="text-sm font-medium text-ink">
          {formatDDMMYYYY(windowStart)} – {formatDDMMYYYY(windowEnd)}
        </span>
        <button type="button" onClick={() => shiftWindow(WINDOW_DAYS)} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm text-ink hover:bg-surface">
          Next ›
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-black/5 bg-surface">
        <div style={{ display: "grid", gridTemplateColumns, minWidth: 200 + dayCount * 44 }}>
          <div className="sticky left-0 z-10 border-b border-r border-black/5 bg-background px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Asset
          </div>
          {days.map((day) => {
            const isToday = diffInDays(day, todayInKolkata()) === 0;
            return (
              <div
                key={day.toISOString()}
                className={`border-b border-r border-black/5 px-1 py-2 text-center text-[11px] font-medium num ${
                  isToday ? "bg-primary/10 text-primary" : "text-muted"
                }`}
              >
                {formatDDMMYYYY(day).slice(0, 5)}
              </div>
            );
          })}

          {assets.map((asset, rowIndex) => {
            const gridRow = rowIndex + 2;
            const rowBookings = bookingsByAsset.get(asset.id) ?? [];
            return (
              <div key={asset.id} style={{ display: "contents" }}>
                <div
                  style={{ gridRow }}
                  className="sticky left-0 z-10 flex items-center border-b border-r border-black/5 bg-surface px-3 py-1 text-sm text-ink"
                >
                  <span className="truncate">{asset.name}</span>
                </div>
                <div style={{ gridRow, gridColumn: `2 / span ${dayCount}` }} className="relative border-b border-black/5">
                  <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(44px, 1fr))` }}>
                    {days.map((day) => (
                      <div key={day.toISOString()} className="border-r border-black/5 last:border-r-0" />
                    ))}
                  </div>
                  <div className="grid" style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(44px, 1fr))` }}>
                    {rowBookings.map((booking) => {
                      const bookingFrom = new Date(booking.rentFrom);
                      const bookingTo = new Date(booking.rentTo);
                      const clippedStartDate = maxDate(bookingFrom, windowStart);
                      const clippedEndDate = minDate(bookingTo, windowEnd);
                      const startCol = diffInDays(clippedStartDate, windowStart) + 1;
                      const spanDays = diffInDays(clippedEndDate, clippedStartDate) + 1;
                      return (
                        <TimelineBar
                          key={booking.bookingId + booking.assetId}
                          booking={booking}
                          gridColumn={`${startCol} / span ${spanDays}`}
                          gridRow={1}
                          clippedStart={bookingFrom.getTime() < windowStart.getTime()}
                          clippedEnd={bookingTo.getTime() > windowEnd.getTime()}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
