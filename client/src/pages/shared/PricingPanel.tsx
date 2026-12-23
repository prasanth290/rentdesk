import { useEffect, useState } from "react";
import type { PricingDiscountType, RentoutPricingDTO, RoundOffMode } from "@aeoncare/shared";
import { computePricing, formatCentsINR, fromBasisPoints, fromCents, toBasisPoints, toCents } from "@aeoncare/shared";
import { useUpdatePricing } from "../../hooks/useRentouts.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function PricingPanel({ rentoutId, pricing }: { rentoutId: string; pricing: RentoutPricingDTO }) {
  const updatePricing = useUpdatePricing(rentoutId);
  /** The bill settings are tucked away: most visits are to take money, not change the bill. */
  const [editing, setEditing] = useState(false);

  const [discountType, setDiscountType] = useState<PricingDiscountType | "">(pricing.discountType ?? "");
  const [discountValue, setDiscountValue] = useState(
    pricing.discountType === "percent" ? fromBasisPoints(pricing.discountValue).toString() : fromCents(pricing.discountValue).toString(),
  );
  const [shipping, setShipping] = useState(fromCents(pricing.shippingAmountCents).toString());
  const [labour, setLabour] = useState(fromCents(pricing.labourChargesCents).toString());
  const [gstEnabled, setGstEnabled] = useState(pricing.gstEnabled);
  const [gstPercent, setGstPercent] = useState(fromBasisPoints(pricing.gstPercentBasisPoints).toString());
  const [roundOffEnabled, setRoundOffEnabled] = useState(pricing.roundOffEnabled);
  const [roundOffMode, setRoundOffMode] = useState<RoundOffMode>(pricing.roundOffMode ?? "nearest_one");

  useEffect(() => {
    setDiscountType(pricing.discountType ?? "");
    setDiscountValue(
      pricing.discountType === "percent"
        ? fromBasisPoints(pricing.discountValue).toString()
        : fromCents(pricing.discountValue).toString(),
    );
    setShipping(fromCents(pricing.shippingAmountCents).toString());
    setLabour(fromCents(pricing.labourChargesCents).toString());
    setGstEnabled(pricing.gstEnabled);
    setGstPercent(fromBasisPoints(pricing.gstPercentBasisPoints).toString());
    setRoundOffEnabled(pricing.roundOffEnabled);
    setRoundOffMode(pricing.roundOffMode ?? "nearest_one");
  }, [pricing]);

  function commit(patch: Partial<{
    discountType: PricingDiscountType | null;
    discountValue: number;
    shippingAmountCents: number;
    labourChargesCents: number;
    gstEnabled: boolean;
    gstPercentBasisPoints: number;
    roundOffEnabled: boolean;
    roundOffMode: RoundOffMode | null;
  }>) {
    updatePricing.mutate(patch);
  }

  // Live local preview using the same pure formula the server uses — always in sync since
  // it's fed the same persisted inputs, and gives instant feedback before the round-trip lands.
  const preview = computePricing({
    rentAmountCents: pricing.rentAmountCents,
    discountType: (discountType || null) as PricingDiscountType | null,
    discountValue: discountType === "percent" ? toBasisPoints(Number(discountValue) || 0) : toCents(Number(discountValue) || 0),
    shippingAmountCents: toCents(Number(shipping) || 0),
    labourChargesCents: toCents(Number(labour) || 0),
    gstEnabled,
    gstPercentBasisPoints: toBasisPoints(Number(gstPercent) || 0),
    roundOffEnabled,
    roundOffMode,
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl border border-black/5 bg-background/60 p-4 text-sm">
        <span className="text-muted">Rent amount</span>
        <span className="num text-right font-medium text-ink">{formatCentsINR(preview.rentAmountCents)}</span>
        <span className="text-muted">Discount</span>
        <span className="num text-right text-ink">− {formatCentsINR(preview.discountAmountCents)}</span>
        <span className="text-muted">Shipping + labour</span>
        <span className="num text-right text-ink">
          + {formatCentsINR(toCents(Number(shipping) || 0) + toCents(Number(labour) || 0))}
        </span>
        <span className="text-muted">Taxable amount</span>
        <span className="num text-right text-ink">{formatCentsINR(preview.taxableAmountCents)}</span>
        {gstEnabled && (
          <>
            <span className="text-muted">CGST + SGST</span>
            <span className="num text-right text-ink">
              {formatCentsINR(preview.cgstAmountCents)} + {formatCentsINR(preview.sgstAmountCents)}
            </span>
          </>
        )}
        <span className="text-muted">Total amount</span>
        <span className="num text-right text-ink">{formatCentsINR(preview.totalAmountCents)}</span>
        {roundOffEnabled && (
          <>
            <span className="text-muted">Round off</span>
            <span className="num text-right text-ink">
              {preview.roundOffAdjustmentCents >= 0 ? "+ " : "− "}
              {formatCentsINR(Math.abs(preview.roundOffAdjustmentCents))}
            </span>
          </>
        )}
        <span className="font-semibold text-ink">Grand total</span>
        <span className="num text-right text-lg font-semibold text-primary">{formatCentsINR(preview.grandTotalCents)}</span>
        <span className="text-muted">Deposit total</span>
        <span className="num text-right text-ink">{formatCentsINR(pricing.depositTotalCents)}</span>
      </div>

      <button
        type="button"
        onClick={() => setEditing((v) => !v)}
        aria-expanded={editing}
        className="flex items-center gap-2 self-start whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-background"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          {editing ? <path d="m6 15 6-6 6 6" /> : <path d="m6 9 6 6 6-6" />}
        </svg>
        {editing ? "Done editing" : "Edit bill"}
        {!editing ? <span className="hidden text-xs font-normal text-muted sm:inline">discount, shipping, labour, GST, round off</span> : null}
      </button>

      {editing ? (
      <div className="grid grid-cols-2 gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Discount</span>
          <div className="flex gap-2">
            <select
              className={`${inputClass} w-24 shrink-0`}
              value={discountType}
              onChange={(e) => {
                const next = e.target.value as PricingDiscountType | "";
                setDiscountType(next);
                commit({ discountType: next || null, discountValue: 0 });
                setDiscountValue("0");
              }}
            >
              <option value="">None</option>
              <option value="percent">%</option>
              <option value="amount">₹</option>
            </select>
            <input
              type="number"
              className={`${inputClass} w-full`}
              value={discountValue}
              disabled={!discountType}
              onChange={(e) => setDiscountValue(e.target.value)}
              onBlur={() =>
                commit({
                  discountValue:
                    discountType === "percent" ? toBasisPoints(Number(discountValue) || 0) : toCents(Number(discountValue) || 0),
                })
              }
            />
          </div>
        </div>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Shipping amount</span>
          <input
            type="number"
            className={inputClass}
            value={shipping}
            onChange={(e) => setShipping(e.target.value)}
            onBlur={() => commit({ shippingAmountCents: toCents(Number(shipping) || 0) })}
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Labour charges</span>
          <input
            type="number"
            className={inputClass}
            value={labour}
            onChange={(e) => setLabour(e.target.value)}
            onBlur={() => commit({ labourChargesCents: toCents(Number(labour) || 0) })}
          />
        </label>

        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">GST</span>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={gstEnabled}
              onChange={(e) => {
                setGstEnabled(e.target.checked);
                commit({ gstEnabled: e.target.checked });
              }}
            />
            <input
              type="number"
              className={`${inputClass} w-full`}
              value={gstPercent}
              disabled={!gstEnabled}
              onChange={(e) => setGstPercent(e.target.value)}
              onBlur={() => commit({ gstPercentBasisPoints: toBasisPoints(Number(gstPercent) || 0) })}
            />
            <span className="text-sm text-muted">%</span>
          </div>
        </div>

        <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Round off</span>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={roundOffEnabled}
              onChange={(e) => {
                setRoundOffEnabled(e.target.checked);
                commit({ roundOffEnabled: e.target.checked });
              }}
            />
            <select
              className={`${inputClass} w-40`}
              value={roundOffMode}
              disabled={!roundOffEnabled}
              onChange={(e) => {
                const mode = e.target.value as RoundOffMode;
                setRoundOffMode(mode);
                commit({ roundOffMode: mode });
              }}
            >
              <option value="nearest_one">Nearest ₹1</option>
              <option value="nearest_ten">Nearest ₹10</option>
            </select>
          </div>
        </div>
      </div>
      ) : null}
    </div>
  );
}
