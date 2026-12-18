import { z } from "zod";
import { PAYMENT_MODES } from "@aeoncare/shared";

export const paymentInputSchema = z.object({
  purpose: z.enum(["deposit", "payment"]).default("payment"),
  amountCents: z.number().int().positive(),
  paymentDate: z.string(),
  paidBy: z.string().nullable().optional(),
  paymentMode: z.enum(PAYMENT_MODES),
  referenceNumber: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  receiptFileUrl: z.string().nullable().optional(),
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
    amountCents: z.number().int().positive(),
    paymentDate: z.string(),
    paidBy: z.string().nullable(),
    paymentMode: z.enum(PAYMENT_MODES),
    referenceNumber: z.string().nullable(),
    notes: z.string().nullable(),
  })
  .partial();
