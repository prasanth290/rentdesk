import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatCentsINR } from "@aeoncare/shared";
import { useBranch } from "../../../state/branchStore.js";
import { useCreateRent, useCreateRentout, useRecordPayment, useRentout, useUpdateRentout } from "../../../hooks/useRentouts.js";
import { RentoutDetailsForm } from "../../shared/RentoutDetailsForm.js";
import { AssetPickerAndLineItems } from "../../shared/AssetPickerAndLineItems.js";
import { PricingPanel } from "../../shared/PricingPanel.js";
import { emptyDetailsDraft, type DetailsDraft } from "./types.js";

const STEPS = ["Rentout details", "Choose assets", "Add payments"];

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

function toDetailsPayload(draft: DetailsDraft) {
  return {
    customerId: draft.customerId === "" ? 0 : draft.customerId,
    assignedToId: draft.assignedToId === "" ? null : draft.assignedToId,
    rentoutMethod: draft.rentoutMethod,
    transportDate: draft.transportDate || null,
    transportType: draft.transportType || null,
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

function PaymentStep({ rentoutId, onFinish }: { rentoutId: string; onFinish: () => void }) {
  const { data: rentout } = useRentout(rentoutId);
  const recordPayment = useRecordPayment(rentoutId);
  const createRent = useCreateRent(rentoutId);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "bank_transfer" | "cheque" | "other">("cash");
  const [error, setError] = useState<string | null>(null);

  if (!rentout || !rentout.pricing) return <p className="text-sm text-muted">Loading…</p>;

  async function addDeposit() {
    if (!amount) return;
    await recordPayment.mutateAsync({
      purpose: "deposit",
      amountCents: Math.round(Number(amount) * 100),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: mode,
    });
    setAmount("");
  }

  async function finish() {
    setError(null);
    try {
      await createRent.mutateAsync();
      onFinish();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize rentout.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PricingPanel rentoutId={rentoutId} pricing={rentout.pricing} />

      <div className="rounded-xl border border-black/5 p-4">
        <h3 className="mb-3 text-sm font-semibold text-ink">Record deposit / advance</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">Amount</span>
            <input type="number" className={`${inputClass} w-32`} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">Mode</span>
            <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank transfer</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!amount || recordPayment.isPending}
            onClick={addDeposit}
            className="rounded-lg bg-primary/10 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/20"
          >
            Add payment
          </button>
        </div>
        <p className="num mt-3 text-sm text-ink">Deposited so far: {formatCentsINR(rentout.deposited)}</p>
      </div>

      {error && <p className="text-sm text-coral">{error}</p>}

      <button
        type="button"
        disabled={createRent.isPending}
        onClick={finish}
        className="self-end rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
      >
        CREATE RENT
      </button>
    </div>
  );
}

export function RentoutWizard({ type, onClose }: { type: "rentout" | "quotation"; onClose: () => void }) {
  const { selectedBranchId } = useBranch();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<DetailsDraft>(() => emptyDetailsDraft(selectedBranchId));
  const [rentoutId, setRentoutId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const createRentout = useCreateRentout();
  const updateRentout = useUpdateRentout(rentoutId ?? "");
  const createRent = useCreateRent(rentoutId ?? "");
  const { data: rentout } = useRentout(rentoutId);

  function patch(p: Partial<DetailsDraft>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  async function goNext() {
    setError(null);
    if (step === 0) {
      if (!draft.customerId || !draft.branchId || !draft.rentFrom || !draft.rentTo) {
        setError("Customer, branch, and rental dates are required.");
        return;
      }
      try {
        if (!rentoutId) {
          const created = await createRentout.mutateAsync({ type, ...toDetailsPayload(draft) });
          setRentoutId(created.id);
        } else {
          await updateRentout.mutateAsync(toDetailsPayload(draft));
        }
        setStep(1);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save details.");
      }
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  async function createRentDirect() {
    if (!rentoutId) return;
    setError(null);
    try {
      await createRent.mutateAsync();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize rentout.");
    }
  }

  const pending = createRentout.isPending || updateRentout.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-xl bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-black/5 px-6 py-4">
          <h2 className="font-heading text-lg font-semibold text-ink">
            {rentoutId ? `${rentoutId} — New rentout` : "New rentout"}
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
              disabled={i > 0 && !rentoutId}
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
          {step === 0 && <RentoutDetailsForm draft={draft} patch={patch} />}
          {step === 1 && rentoutId && rentout && (
            <AssetPickerAndLineItems
              rentoutId={rentoutId}
              branchId={draft.branchId as number}
              rentFrom={draft.rentFrom}
              rentTo={draft.rentTo}
              lineItems={rentout.lineItems}
            />
          )}
          {step === 2 && rentoutId && <PaymentStep rentoutId={rentoutId} onFinish={onClose} />}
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
            {step === 1 && (
              <button
                type="button"
                disabled={createRent.isPending}
                onClick={createRentDirect}
                className="rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary/5"
              >
                CREATE RENT
              </button>
            )}
            {step < STEPS.length - 1 && (
              <button
                type="button"
                disabled={pending}
                onClick={goNext}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
