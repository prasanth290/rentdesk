import { useState } from "react";
import { useBranch } from "../../../state/branchStore.js";
import { useCreateQuotation, useCreateRentout, useRentout, useUpdateRentout } from "../../../hooks/useRentouts.js";
import { RentoutDetailsForm } from "../../shared/RentoutDetailsForm.js";
import { AssetPickerAndLineItems } from "../../shared/AssetPickerAndLineItems.js";
import { PricingPanel } from "../../shared/PricingPanel.js";
import { emptyDetailsDraft, type DetailsDraft } from "../../Rentouts/wizard/types.js";

const STEPS = ["Quotation details", "Choose assets & pricing"];

function toDetailsPayload(draft: DetailsDraft) {
  return {
    customerId: draft.customerId === "" ? 0 : draft.customerId,
    assignedToId: draft.assignedToId === "" ? null : draft.assignedToId,
    rentoutMethod: draft.rentoutMethod,
    transportDate: null,
    transportType: null,
    bookingDate: draft.bookingDate,
    rentFrom: draft.rentFrom,
    rentTo: draft.rentTo,
    rentalDurationValue: draft.rentalDurationValue ? Number(draft.rentalDurationValue) : null,
    rentalDurationUnit: draft.rentalDurationUnit || null,
    referralPerson: draft.referralPerson || null,
    sourceCode: draft.sourceCode || null,
    branchId: draft.branchId === "" ? 0 : draft.branchId,
    billingAddress: draft.billingAddress || null,
    shippingAddress: draft.shippingAddress || null,
    rentalPurpose: draft.rentalPurpose || null,
    notes: draft.notes || null,
    termsTemplate: draft.termsTemplate || null,
    orderSource: draft.orderSource || null,
  };
}

export function QuotationWizard({ onClose }: { onClose: () => void }) {
  const { selectedBranchId } = useBranch();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<DetailsDraft>(() => emptyDetailsDraft(selectedBranchId));
  const [quotationId, setQuotationId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const createRentout = useCreateRentout();
  const updateRentout = useUpdateRentout(quotationId ?? "");
  const createQuotation = useCreateQuotation(quotationId ?? "");
  const { data: quotation } = useRentout(quotationId);

  function patch(p: Partial<DetailsDraft>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  async function goNext() {
    setError(null);
    if (!draft.customerId || !draft.branchId || !draft.rentFrom || !draft.rentTo) {
      setError("Customer, branch, and rental dates are required.");
      return;
    }
    try {
      if (!quotationId) {
        const created = await createRentout.mutateAsync({ type: "quotation", ...toDetailsPayload(draft) });
        setQuotationId(created.id);
      } else {
        await updateRentout.mutateAsync(toDetailsPayload(draft));
      }
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save details.");
    }
  }

  async function finish() {
    if (!quotationId) return;
    setError(null);
    try {
      await createQuotation.mutateAsync();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create quotation.");
    }
  }

  const pending = createRentout.isPending || updateRentout.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-xl bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-black/5 px-6 py-4">
          <h2 className="font-heading text-lg font-semibold text-ink">
            {quotationId ? `${quotationId} — New quotation` : "New quotation"}
          </h2>
          <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-muted hover:bg-background" aria-label="Close">
            ×
          </button>
        </div>

        <div className="flex gap-1 border-b border-black/5 px-6 py-3">
          {STEPS.map((label, i) => (
            <button
              key={label}
              type="button"
              disabled={i > 0 && !quotationId}
              onClick={() => setStep(i)}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                i === step ? "bg-primary text-white" : i < step ? "bg-primary/10 text-primary" : "bg-background text-muted"
              }`}
            >
              {i + 1}. {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 0 && <RentoutDetailsForm draft={draft} patch={patch} showTransportFields={false} />}
          {step === 1 && quotationId && quotation && (
            <div className="flex flex-col gap-6">
              <AssetPickerAndLineItems
                rentoutId={quotationId}
                branchId={draft.branchId as number}
                rentFrom={draft.rentFrom}
                rentTo={draft.rentTo}
                lineItems={quotation.lineItems}
              />
              {quotation.pricing && <PricingPanel rentoutId={quotationId} pricing={quotation.pricing} />}
            </div>
          )}
          {error && <p className="mt-4 text-sm text-coral">{error}</p>}
        </div>

        <div className="flex items-center justify-between border-t border-black/5 px-6 py-4">
          <button
            type="button"
            onClick={() => setStep(Math.max(0, step - 1))}
            disabled={step === 0}
            className="rounded-lg px-4 py-2 text-sm font-medium text-ink disabled:opacity-40"
          >
            Back
          </button>
          <div className="flex gap-2">
            {step === 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={goNext}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                Next
              </button>
            )}
            {step === 1 && (
              <button
                type="button"
                disabled={createQuotation.isPending}
                onClick={finish}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
              >
                CREATE QUOTATION
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
