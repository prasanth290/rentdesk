import { useQuery } from "@tanstack/react-query";
import type { BookingStatus, CalendarBookingDTO, RecordType } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface BookingFilters {
  recordType: RecordType;
  from?: string;
  to?: string;
  status?: BookingStatus[];
  branchId?: number;
}

export function useCalendarBookings(filters: BookingFilters) {
  return useQuery({
    queryKey: ["calendar-bookings", filters],
    queryFn: () =>
      api.get<CalendarBookingDTO[]>(
        `/rentouts/bookings${buildQuery({
          type: filters.recordType,
          from: filters.from,
          to: filters.to,
          status: filters.status,
          branchId: filters.branchId,
        })}`,
      ),
  });
}
