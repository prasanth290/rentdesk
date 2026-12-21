import { z } from "zod";
import {
  BOOKING_STATUSES,
  TIME_RE,
  DURATION_UNITS,
  PRICING_DISCOUNT_TYPES,
  RECORD_TYPES,
  RENTOUT_METHODS,
  ROUND_OFF_MODES,
} from "@aeoncare/shared";

function toArray(value: unknown): unknown[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** Optional "HH:MM"; an empty value clears it. */
const timeField = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null))
  .refine((v) => v == null || TIME_RE.test(v), "Use a time like 10:30");

export const rentoutDetailsInputSchema = z.object({
  customerId: z.number().int(),
  assignedToId: z.number().int().nullable().optional(),
  driverId: z.number().int().nullable().optional(),
  rentoutMethod: z.enum(RENTOUT_METHODS).default("day_hour"),
  transportDate: z.string().nullable().optional(),
  transportType: z.string().nullable().optional(),
  bookingDate: z.string(),
  rentFrom: z.string(),
  rentTo: z.string(),
  transportTime: timeField,
  rentFromTime: timeField,
  rentToTime: timeField,
  rentalDurationValue: z.number().int().positive().nullable().optional(),
  rentalDurationUnit: z.enum(DURATION_UNITS).nullable().optional(),
  referralPerson: z.string().nullable().optional(),
  sourceCode: z.string().nullable().optional(),
  branchId: z.number().int(),
  billingAddress: z.string().nullable().optional(),
  shippingAddress: z.string().nullable().optional(),
  rentalPurpose: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  termsTemplate: z.string().nullable().optional(),
  orderSource: z.string().nullable().optional(),
});

export const createRentoutSchema = rentoutDetailsInputSchema.extend({
  type: z.enum(RECORD_TYPES),
});

export const updateRentoutSchema = rentoutDetailsInputSchema.partial().extend({
  status: z.enum(BOOKING_STATUSES).optional(),
});

export const lineItemInputSchema = z.object({
  assetId: z.number().int(),
  unit: z.string().nullable().optional(),
  transportDate: z.string().nullable().optional(),
  rentFrom: z.string(),
  rentTo: z.string(),
  qty: z.number().int().positive().default(1),
  branchId: z.number().int(),
  serialNo: z.string().nullable().optional(),
  assetPriceCents: z.number().int().nonnegative(),
  totalPriceCents: z.number().int().nonnegative(),
  depositCents: z.number().int().nonnegative().default(0),
  totalDepositCents: z.number().int().nonnegative().default(0),
  comment: z.string().nullable().optional(),
});

export const pricingInputSchema = z.object({
  discountType: z.enum(PRICING_DISCOUNT_TYPES).nullable().optional(),
  discountValue: z.number().int().nonnegative().optional(),
  shippingAmountCents: z.number().int().nonnegative().optional(),
  labourChargesCents: z.number().int().nonnegative().optional(),
  gstEnabled: z.boolean().optional(),
  gstPercentBasisPoints: z.number().int().min(0).max(10000).optional(),
  roundOffEnabled: z.boolean().optional(),
  roundOffMode: z.enum(ROUND_OFF_MODES).nullable().optional(),
});

export const rentoutQuerySchema = z.object({
  type: z.enum(RECORD_TYPES).optional(),
  status: z.preprocess(toArray, z.array(z.enum(BOOKING_STATUSES))).default([]),
  branchId: z.coerce.number().int().optional(),
  customerId: z.coerce.number().int().optional(),
  q: z.string().optional(),
  searchOnAssets: z.coerce.boolean().optional(),
});
