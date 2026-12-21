import { useState } from "react";
import {
  useFloating,
  useHover,
  useClick,
  useDismiss,
  useInteractions,
  offset,
  flip,
  shift,
  autoUpdate,
  FloatingPortal,
} from "@floating-ui/react";
import type { CalendarBookingDTO } from "@aeoncare/shared";
import { formatDDMMYYYY, STATUS_COLORS, formatDateTime } from "@aeoncare/shared";

export function BookingTooltip({ booking, children }: { booking: CalendarBookingDTO; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "top",
    middleware: [offset(8), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, { enabled: true });
  const click = useClick(context, { enabled: true });
  const dismiss = useDismiss(context);

  const { getReferenceProps, getFloatingProps } = useInteractions([hover, click, dismiss]);

  return (
    <>
      <span ref={refs.setReference} {...getReferenceProps()} className="block h-full w-full">
        {children}
      </span>
      {open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps()}
            className="z-50 w-56 rounded-lg border border-black/10 bg-surface p-3 text-xs shadow-lg"
          >
            <p className="font-heading text-sm font-semibold text-ink">{booking.customerName}</p>
            <p className="mt-0.5 text-muted">{booking.assetName}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[booking.status] }} aria-hidden />
              <span className="font-medium text-ink">{booking.status}</span>
            </div>
            <p className="num mt-1 text-muted">
              {formatDateTime(booking.rentFrom, booking.rentFromTime)} – {formatDateTime(booking.rentTo, booking.rentToTime)}
            </p>
          </div>
        </FloatingPortal>
      )}
    </>
  );
}
