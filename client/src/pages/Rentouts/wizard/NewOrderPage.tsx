import { useState } from "react";
import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { formatCentsINR } from "@aeoncare/shared";
import { useBranch } from "../../../state/branchStore.js";
import {
  useCreateQuotation,
  useCreateRent,
  useCreateRentout,
  useRecordPayment,
  useRentout,
  useUpdateRentout,
} from "../../../hooks/useRentouts.js";
import { FloatInput, FloatSelect, FormFooter, btn } from "../../../components/form/Float.js";
import { RentoutDetailsForm, daysBetween } from "../../shared/RentoutDetailsForm.js";
import { AssetPickerAndLineItems } from "../../shared/AssetPickerAndLineItems.js";
import { PricingPanel } from "../../shared/PricingPanel.js";
import { emptyDetailsDraft, type DetailsDraft } from "./types.js";

type OrderType = "rentout" | "quotation";

function toDetailsPayload(draft: DetailsDraft, type: OrderType) {
  const transport = type === "rentout";
  return {
    customerId: draft.customerId === "" ? 0 : draft.customerId,
    assignedToId: draft.assignedToId === "" ? null : draft.assignedToId,
    rentoutMethod: draft.rentoutMethod,
    transportDate: transport ? draft.transportDate || null : null,
    transportTime: transport && draft.transportDate ? draft.transportTime || null : null,
    rentFromTime: draft.rentFromTime || null,
    rentToTime: draft.rentToTime || null,
    transportType: transport ? draft.transportType || null : null,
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

function durationLabel(draft: DetailsDraft) {
  const n = Number(draft.rentalDurationValue) || daysBetween(draft.rentFrom, draft.rentTo);
  if (!n) return "… Days";
  const unit = draft.rentalDurationUnit || "day";
  return `${n} ${unit[0].toUpperCase()}${unit.slice(1)}${n === 1 ? "" : "s"}`;
}

function Stepper({ steps, current, onPick, canPick }: { steps: string[]; current: number; onPick: (i: number) => void; canPick: (i: number) => boolean }) {
  return (
    <div className="mx-3 mt-2 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      {steps.map((label, i) => (
        <div key={label} className="flex items-center gap-3">
          {i > 0 && <span className={clsx("h-0.5 w-24", i <= current ? "bg-primary" : "bg-slate-300")} />}
          <button
            type="button"
            disabled={!canPick(i)}
            onClick={() => onPick(i)}
            className="flex items-center gap-2 disabled:cursor-default"
          >
            <span
              className={clsx(
                "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                i <= current ? "bg-primary text-white" : "bg-slate-200 text-slate-500",
              )}
            >
              {i < current ? "✓" : i + 1}
            </span>
            <span className={clsx("text-sm", i === current ? "font-bold text-ink" : "text-slate-500")}>{label}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

function DepositBox({ rentoutId }: { rentoutId: string }) {
  const { data: rentout } = useRentout(rentoutId);
  const recordPayment = useRecordPayment(rentoutId);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "bank_transfer" | "cheque" | "other">("cash");

  async function add() {
    if (!amount) return;
    await recordPayment.mutateAsync({
      purpose: "deposit",
      amountCents: Math.round(Number(amount) * 100),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: mode,
    });
    setAmount("");
  }

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h3 className="mb-4 text-sm font-semibold text-ink">Deposit / advance</h3>
      <div className="flex flex-wrap items-start gap-3">
        <FloatInput label="Amount" type="number" min={0} className="w-40" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <FloatSelect label="Payment mode" className="w-44" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="cheque">Cheque</option>
          <option value="other">Other</option>
        </FloatSelect>
        <button type="button" disabled={!amount || recordPayment.isPending} onClick={add} className={btn.outline + " h-10"}>
          + Add payment
        </button>
        <p className="num ml-auto self-center text-sm text-ink">
          Deposited so far: <b>{formatCentsINR(rentout?.deposited ?? 0)}</b>
        </p>
      </div>
    </div>
  );
}

export function NewOrderPage({ type }: { type: OrderType }) {
  const navigate = useNavigate();
  const { selectedBranchId } = useBranch();
  const listPath = type === "rentout" ? "/rentouts" : "/quotations";
  const noun = type === "rentout" ? "rentout" : "quotation";
  const steps = [type === "rentout" ? "Rentout details" : "Quotation details", "Choose assets"];

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<DetailsDraft>(() => emptyDetailsDraft(selectedBranchId));
  const [orderId, setOrderId] = useState<string>();
  const [error, setError] = useState<string | null>(null);

  const createOrder = useCreateRentout();
  const updateOrder = useUpdateRentout(orderId ?? "");
  const createRent = useCreateRent(orderId ?? "");
  const createQuotation = useCreateQuotation(orderId ?? "");
  const { data: order } = useRentout(orderId);

  const patch = (p: Partial<DetailsDraft>) => setDraft((d) => ({ ...d, ...p }));

  async function saveDetails() {
    setError(null);
    if (!draft.customerId || !draft.branchId || !draft.rentFrom || !draft.rentTo) {
      setError("Customer, default branch, rent from and rent to are required.");
      return;
    }
    try {
      if (!orderId) {
        const created = await createOrder.mutateAsync({ type, ...toDetailsPayload(draft, type) });
        setOrderId(created.id);
      } else {
        await updateOrder.mutateAsync(toDetailsPayload(draft, type));
      }
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save details.");
    }
  }

  async function finish() {
    if (!orderId) return;
    setError(null);
    try {
      if (type === "rentout") await createRent.mutateAsync();
      else await createQuotation.mutateAsync();
      navigate(`${listPath}/${orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not create ${noun}.`);
    }
  }

  const saving = createOrder.isPending || updateOrder.isPending;
  const finishing = createRent.isPending || createQuotation.isPending;

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-3 mt-3 flex items-center gap-3">
        <button type="button" onClick={() => navigate(listPath)} aria-label="Back to list" className="rounded-md p-1 text-ink hover:bg-surface">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
        </button>
        <h1 className="text-lg font-bold text-ink">{orderId ? `${orderId} · New ${noun}` : `New ${noun}`}</h1>
        <span className="ml-auto flex items-center gap-1.5 rounded-lg bg-slate-200/70 px-2.5 py-1 text-xs font-semibold text-primary">
          ⏱ Rental duration: {durationLabel(draft)}
        </span>
      </div>

      <Stepper steps={steps} current={step} onPick={setStep} canPick={(i) => i === 0 || !!orderId} />

      <div className="flex-1">
        {step === 0 ? (
          <div className="mx-3 mt-3 rounded-xl border border-line bg-surface p-4 pt-5">
            <RentoutDetailsForm draft={draft} patch={patch} showTransportFields={type === "rentout"} />
          </div>
        ) : orderId && order ? (
          <div className="mx-3 mt-3 flex flex-col gap-3">
            <div className="rounded-xl border border-line bg-surface p-4">
              <AssetPickerAndLineItems
                rentoutId={orderId}
                branchId={draft.branchId as number}
                rentFrom={draft.rentFrom}
                rentTo={draft.rentTo}
                lineItems={order.lineItems}
              />
            </div>
            {order.pricing ? (
              <div className="rounded-xl border border-line bg-surface p-4">
                <PricingPanel rentoutId={orderId} pricing={order.pricing} />
              </div>
            ) : null}
            {type === "rentout" ? <DepositBox rentoutId={orderId} /> : null}
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-muted">Loading…</p>
        )}
        {error ? <p className="mx-3 mt-3 rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p> : null}
      </div>

      <FormFooter info={step === 0 ? "Fill in the order details, then continue to choose assets" : `Add assets and pricing, then create the ${noun}`}>
        {step === 0 ? (
          <>
            <button type="button" onClick={() => navigate(listPath)} className={btn.ghost}>
              Back to list
            </button>
            <button type="button" disabled={saving} onClick={saveDetails} className={btn.green}>
              {saving ? "Saving…" : "Save & continue"} <span aria-hidden>→</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setStep(0)} className={btn.ghost}>
              ← Details
            </button>
            <button type="button" disabled={finishing || !order?.lineItems.length} onClick={finish} className={btn.green}>
              {finishing ? "Creating…" : type === "rentout" ? "Create rent" : "Create quotation"}
            </button>
          </>
        )}
      </FormFooter>
    </div>
  );
}
