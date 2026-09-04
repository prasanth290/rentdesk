import { z } from "zod";
import { BOOKING_STATUSES, RECORD_TYPES } from "@aeoncare/shared";

function toArray(value: unknown): unknown[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export const bookingQuerySchema = z.object({
  type: z.enum(RECORD_TYPES).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  branchId: z.coerce.number().int().optional(),
  status: z.preprocess(toArray, z.array(z.enum(BOOKING_STATUSES))).default([]),
});
