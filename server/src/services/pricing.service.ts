import { prisma } from "../lib/prisma.js";
import { computePricing } from "@aeoncare/shared";
import type { PricingDiscountType, RoundOffMode } from "@aeoncare/shared";

export interface PricingInputPatch {
  discountType?: PricingDiscountType | null;
  discountValue?: number;
  shippingAmountCents?: number;
  labourChargesCents?: number;
  gstEnabled?: boolean;
  gstPercentBasisPoints?: number;
  roundOffEnabled?: boolean;
  roundOffMode?: RoundOffMode | null;
}

/** Recomputes rentAmountCents from live line items and re-derives the full §4.1 pricing result. Source of truth. */
export async function recomputePricing(rentoutId: string) {
  const [lineItems, pricing] = await Promise.all([
    prisma.rentoutLineItem.findMany({ where: { rentoutId } }),
    prisma.rentoutPricing.upsert({
      where: { rentoutId },
      create: { rentoutId },
      update: {},
    }),
  ]);

  const rentAmountCents = lineItems.reduce((sum, li) => sum + li.totalPriceCents, 0);
  const depositTotalCents = lineItems.reduce((sum, li) => sum + li.totalDepositCents, 0);

  const result = computePricing({
    rentAmountCents,
    discountType: (pricing.discountType as PricingDiscountType | null) ?? null,
    discountValue: pricing.discountValue,
    shippingAmountCents: pricing.shippingAmountCents,
    labourChargesCents: pricing.labourChargesCents,
    gstEnabled: pricing.gstEnabled,
    gstPercentBasisPoints: pricing.gstPercentBasisPoints,
    roundOffEnabled: pricing.roundOffEnabled,
    roundOffMode: (pricing.roundOffMode as RoundOffMode | null) ?? null,
  });

  return prisma.rentoutPricing.update({
    where: { rentoutId },
    data: {
      rentAmountCents: result.rentAmountCents,
      cgstAmountCents: result.cgstAmountCents,
      sgstAmountCents: result.sgstAmountCents,
      totalAmountCents: result.totalAmountCents,
      grandTotalCents: result.grandTotalCents,
      depositTotalCents,
    },
  });
}

/** Applies a partial pricing-panel patch (discount/shipping/labour/GST/round-off), then recomputes. */
export async function updatePricingInputs(rentoutId: string, patch: PricingInputPatch) {
  await prisma.rentoutPricing.upsert({
    where: { rentoutId },
    create: { rentoutId, ...patch },
    update: patch,
  });
  return recomputePricing(rentoutId);
}
