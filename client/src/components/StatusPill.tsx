import { STATUS_COLORS } from "@aeoncare/shared";
import type { BookingStatus } from "@aeoncare/shared";

export function StatusPill({ status }: { status: BookingStatus }) {
  const color = STATUS_COLORS[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ backgroundColor: `${color}22`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {status}
    </span>
  );
}
