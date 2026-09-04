import clsx from "clsx";
import type { CalendarBookingDTO } from "@aeoncare/shared";
import { STATUS_COLORS } from "@aeoncare/shared";
import { BookingTooltip } from "./BookingTooltip.js";

export function TimelineBar({
  booking,
  gridColumn,
  gridRow,
  clippedStart,
  clippedEnd,
}: {
  booking: CalendarBookingDTO;
  gridColumn: string;
  gridRow: number;
  clippedStart: boolean;
  clippedEnd: boolean;
}) {
  return (
    <div style={{ gridColumn, gridRow }} className="flex items-center px-0.5 py-1">
      <BookingTooltip booking={booking}>
        <div
          className={clsx(
            "flex h-6 w-full items-center overflow-hidden px-2 text-[11px] font-medium text-white shadow-sm",
            clippedStart ? "rounded-l-none" : "rounded-l-md",
            clippedEnd ? "rounded-r-none" : "rounded-r-md",
          )}
          style={{ backgroundColor: STATUS_COLORS[booking.status] }}
        >
          {clippedStart && <span className="mr-1" aria-hidden>«</span>}
          <span className="truncate">{booking.customerName}</span>
          {clippedEnd && <span className="ml-auto" aria-hidden>»</span>}
        </div>
      </BookingTooltip>
    </div>
  );
}
