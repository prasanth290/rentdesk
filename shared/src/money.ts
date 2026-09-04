import { formatINR } from "./currency.js";
import type { RoundOffMode } from "./types.js";

/** Rupees (possibly fractional) -> integer paise. */
export function toCents(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Integer paise -> rupees. */
export function fromCents(cents: number): number {
  return cents / 100;
}

export function formatCentsINR(cents: number): string {
  return formatINR(fromCents(cents));
}

/** Percent (possibly fractional, e.g. 18.5) -> integer basis points (1850). */
export function toBasisPoints(percent: number): number {
  return Math.round(percent * 100);
}

/** Integer basis points -> percent (1800 -> 18). */
export function fromBasisPoints(basisPoints: number): number {
  return basisPoints / 100;
}

export type DiscountKind = "percent" | "amount";

export interface PricingInput {
  /** Sum of line_item.totalPriceCents across the rentout/quotation. */
  rentAmountCents: number;
  discountType: DiscountKind | null;
  /** Basis points if discountType is 'percent', cents if 'amount'. */
  discountValue: number;
  shippingAmountCents: number;
  labourChargesCents: number;
  gstEnabled: boolean;
  gstPercentBasisPoints: number;
  roundOffEnabled: boolean;
  roundOffMode: RoundOffMode | null;
}

export interface PricingResult {
  rentAmountCents: number;
  discountAmountCents: number;
  taxableAmountCents: number;
  gstAmountCents: number;
  cgstAmountCents: number;
  sgstAmountCents: number;
  totalAmountCents: number;
  grandTotalCents: number;
  roundOffAdjustmentCents: number;
}

function roundToNearest(cents: number, mode: RoundOffMode): number {
  const unit = mode === "nearest_ten" ? 1000 : 100; // 10 rupees / 1 rupee, in paise
  return Math.round(cents / unit) * unit;
}

/**
 * Canonical §4.1 pricing formula, pure integer (paise) arithmetic:
 *   rent_amount -> discount -> +shipping+labour -> GST -> CGST/SGST split -> round-off
 * Used identically by the Quotation live pricing panel and the Rentout Payments-tab panel,
 * both client-side (for instant feedback) and server-side (source of truth).
 */
export function computePricing(input: PricingInput): PricingResult {
  const rentAmountCents = Math.max(0, Math.round(input.rentAmountCents));

  let discountAmountCents = 0;
  if (input.discountType === "percent") {
    discountAmountCents = Math.round((rentAmountCents * input.discountValue) / 10000);
  } else if (input.discountType === "amount") {
    discountAmountCents = Math.round(input.discountValue);
  }
  discountAmountCents = Math.min(discountAmountCents, rentAmountCents);

  const taxableAmountCents = Math.max(
    0,
    rentAmountCents - discountAmountCents + Math.round(input.shippingAmountCents) + Math.round(input.labourChargesCents),
  );

  const gstAmountCents = input.gstEnabled
    ? Math.round((taxableAmountCents * input.gstPercentBasisPoints) / 10000)
    : 0;
  const cgstAmountCents = Math.floor(gstAmountCents / 2);
  const sgstAmountCents = gstAmountCents - cgstAmountCents;

  const totalAmountCents = taxableAmountCents + gstAmountCents;
  const grandTotalCents =
    input.roundOffEnabled && input.roundOffMode ? roundToNearest(totalAmountCents, input.roundOffMode) : totalAmountCents;

  return {
    rentAmountCents,
    discountAmountCents,
    taxableAmountCents,
    gstAmountCents,
    cgstAmountCents,
    sgstAmountCents,
    totalAmountCents,
    grandTotalCents,
    roundOffAdjustmentCents: grandTotalCents - totalAmountCents,
  };
}
