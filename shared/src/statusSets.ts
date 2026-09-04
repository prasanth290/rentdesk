import type { BookingStatus } from "./types.js";
import { toDateOnly } from "./date.js";

/** Statuses meaning "physically out with the customer right now". */
export const ACTIVE_OUT_STATUSES: BookingStatus[] = ["Delivered", "Partially delivered", "Ongoing", "Overdue", "Pending Cancel"];

/** Statuses that no longer hold stock or count toward active KPIs. */
export const TERMINAL_STATUSES: BookingStatus[] = ["Completed", "Cancelled"];

/** Statuses counting as an "active rentout" for dashboard/report KPIs. */
export const ACTIVE_RENTOUT_STATUSES: BookingStatus[] = [
  "Upcoming",
  "Ongoing",
  "Delivered",
  "Partially delivered",
  "Overdue",
  "Pending Cancel",
  "Postponed",
];

/** Quotation statuses still considered "open" (not converted, not cancelled). */
export const OPEN_QUOTATION_STATUSES: BookingStatus[] = ["Draft", "Upcoming", "Postponed"];

/**
 * §4.4: Overdue is derived, not user-set — true whenever rent_to has passed and the
 * record hasn't reached a terminal status. Callers should treat this as the read-time
 * check (or scheduled-job condition) that flags/filters a record as Overdue.
 */
export function isOverdue(rentTo: Date | string, status: BookingStatus, today: Date): boolean {
  if (TERMINAL_STATUSES.includes(status)) return false;
  return toDateOnly(rentTo).getTime() < toDateOnly(today).getTime();
}
