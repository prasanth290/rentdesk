import { prisma } from "../lib/prisma.js";
import type { CalendarBookingDTO, BookingStatus, RecordType } from "@aeoncare/shared";

export interface BookingFilters {
  type?: RecordType;
  from?: string;
  to?: string;
  status?: BookingStatus[];
  branchId?: number;
}

export async function getBookings(filters: BookingFilters): Promise<CalendarBookingDTO[]> {
  const rentouts = await prisma.rentout.findMany({
    where: {
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      ...(filters.status?.length ? { status: { in: filters.status } } : {}),
      ...(filters.from ? { rentTo: { gte: new Date(filters.from) } } : {}),
      ...(filters.to ? { rentFrom: { lte: new Date(filters.to) } } : {}),
    },
    include: { lineItems: { include: { asset: true } }, customer: true },
    orderBy: { rentFrom: "asc" },
  });

  const rows: CalendarBookingDTO[] = [];
  for (const r of rentouts) {
    for (const item of r.lineItems) {
      rows.push({
        bookingId: r.id,
        recordType: r.type as RecordType,
        assetId: item.assetId,
        assetName: item.asset.name,
        customerName: r.customer.name,
        rentFrom: r.rentFrom.toISOString(),
        rentTo: r.rentTo.toISOString(),
        rentFromTime: r.rentFromTime,
        rentToTime: r.rentToTime,
        status: r.status as BookingStatus,
        branchId: r.branchId,
      });
    }
  }
  return rows;
}
