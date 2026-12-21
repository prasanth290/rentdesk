import { useMemo } from "react";
import { addDays, formatDDMMYYYY, STATUS_COLORS, todayInKolkata, formatDateTime } from "@aeoncare/shared";
import { useCalendarBookings } from "../../hooks/useCalendarBookings.js";
import { useBranch } from "../../state/branchStore.js";
import { useCalendarStore } from "../../state/calendarStore.js";

export function AgendaView() {
  const { selectedBranchId } = useBranch();
  const { date, recordTypes, statuses } = useCalendarStore();

  const anchor = date ? new Date(`${date}T00:00:00Z`) : todayInKolkata();
  const rangeFrom = addDays(anchor, -30).toISOString();
  const rangeTo = addDays(anchor, 30).toISOString();

  const { data: bookings = [], isLoading } = useCalendarBookings({
    recordTypes,
    from: rangeFrom,
    to: rangeTo,
    status: statuses,
    branchId: selectedBranchId,
  });

  const sorted = useMemo(
    () => [...bookings].sort((a, b) => new Date(a.rentFrom).getTime() - new Date(b.rentFrom).getTime()),
    [bookings],
  );

  if (isLoading) return <p className="p-6 text-sm text-muted">Loading…</p>;
  if (sorted.length === 0) return <p className="p-6 text-sm text-muted">No bookings match the current filters.</p>;

  return (
    <ul className="flex flex-col gap-2 rounded-xl border border-black/5 bg-surface p-2">
      {sorted.map((b) => (
        <li key={b.bookingId + b.assetId} className="flex items-center gap-4 rounded-lg px-3 py-2.5 hover:bg-background">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: STATUS_COLORS[b.status] }} aria-hidden />
          <span className="num w-24 shrink-0 text-xs text-muted">
            {formatDateTime(b.rentFrom, b.rentFromTime)} – {formatDateTime(b.rentTo, b.rentToTime)}
          </span>
          <span className="w-24 shrink-0 font-medium text-ink">{b.bookingId}</span>
          <span className="flex-1 truncate text-ink">{b.customerName}</span>
          <span className="flex-1 truncate text-muted">{b.assetName}</span>
          <span className="text-xs font-medium text-ink">{b.status}</span>
        </li>
      ))}
    </ul>
  );
}
