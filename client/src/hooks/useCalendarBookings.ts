import { useQueries } from "@tanstack/react-query";
import type { BookingStatus, CalendarBookingDTO, RecordType } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface BookingFilters {
  recordTypes: RecordType[];
  from?: string;
  to?: string;
  status?: BookingStatus[];
  branchId?: number;
}

/** Bookings (one row per order line) for every selected record type, merged. */
export function useCalendarBookings(filters: BookingFilters) {
  const results = useQueries({
    queries: filters.recordTypes.map((type) => ({
      queryKey: ["calendar-bookings", { ...filters, recordTypes: undefined, type }],
      queryFn: () =>
        api.get<CalendarBookingDTO[]>(
          `/rentouts/bookings${buildQuery({ type, from: filters.from, to: filters.to, status: filters.status, branchId: filters.branchId })}`,
        ),
    })),
  });
  return {
    data: results.flatMap((r) => r.data ?? []),
    isLoading: results.some((r) => r.isLoading),
  };
}
