import { z } from "zod";
import { PAYMENT_MODES } from "@aeoncare/shared";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Use a date like 2026-12-21").refine((v) => !Number.isNaN(Date.parse(v)), "That date isn't valid");

export const paymentInputSchema = z.object({
  purpose: z.enum(["deposit", "payment"]).default("payment"),
  amountCents: z.number().int().positive().max(10_000_000_000),
  paymentDate: day,
  paidBy: z.string().max(120).nullable().optional(),
  paymentMode: z.enum(PAYMENT_MODES),
  referenceNumber: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  receiptFileUrl: z.string().regex(/^\/files\/org-\d+\//, "Attach the receipt as a file").nullable().optional(),
});

export const refundInputSchema = paymentInputSchema.extend({
  isDepositRefund: z.boolean().default(false),
});

export const paymentQuerySchema = z.object({
  rentoutId: z.string().optional(),
  purpose: z.string().optional(),
  mode: z.string().optional(),
  q: z.string().optional(),
});

export const paymentUpdateSchema = z
  .object({
    amountCents: z.number().int().positive().max(10_000_000_000),
    paymentDate: day,
    paidBy: z.string().nullable(),
    paymentMode: z.enum(PAYMENT_MODES),
    referenceNumber: z.string().nullable(),
    notes: z.string().nullable(),
  })
  .partial();
