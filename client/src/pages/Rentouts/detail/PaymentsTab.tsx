import { useState } from "react";
import type { PaymentMode, RentoutDTO } from "@aeoncare/shared";
import { formatCentsINR, formatDDMMYYYY } from "@aeoncare/shared";
import { ConfirmDialog } from "../../../components/ConfirmDialog.js";
import { UndoBanner } from "../../../components/UndoBanner.js";
import { PricingPanel } from "../../shared/PricingPanel.js";
import { useRecordPayment, useRecordRefund, useUndoRefund, useRentout } from "../../../hooks/useRentouts.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function PaymentsTab({ rentout }: { rentout: RentoutDTO }) {
  const recordPayment = useRecordPayment(rentout.id);
  const recordRefund = useRecordRefund(rentout.id);
  const undoRefund = useUndoRefund(rentout.id);
  const { refetch } = useRentout(rentout.id);

  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [purpose, setPurpose] = useState<"deposit" | "payment">("payment");
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundIsDeposit, setRefundIsDeposit] = useState(false);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const [undoState, setUndoState] = useState<{ paymentId: number } | null>(null);

  if (!rentout.pricing) return null;

  async function addPayment() {
    if (!amount) return;
    await recordPayment.mutateAsync({
      purpose,
      amountCents: Math.round(Number(amount) * 100),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: mode,
    });
    setAmount("");
  }

  async function submitRefund() {
    setConfirmRefund(false);
    const result = await recordRefund.mutateAsync({
      amountCents: Math.round(Number(refundAmount) * 100),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: mode,
      isDepositRefund: refundIsDeposit,
    });
    setRefundOpen(false);
    setRefundAmount("");
    setUndoState({ paymentId: result.id });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-4 rounded-xl border border-black/5 bg-background/60 p-4 text-sm">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">Deposited</p>
          <p className="num text-lg font-semibold text-ink">{formatCentsINR(rentout.deposited)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">Paid</p>
          <p className="num text-lg font-semibold text-ink">{formatCentsINR(rentout.paid)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">{rentout.rentBalanceOrRefund >= 0 ? "Balance due" : "Refund due"}</p>
          <p className={`num text-lg font-semibold ${rentout.rentBalanceOrRefund >= 0 ? "text-coral" : "text-sage"}`}>
            {formatCentsINR(Math.abs(rentout.rentBalanceOrRefund))}
          </p>
        </div>
      </div>

      <PricingPanel rentoutId={rentout.id} pricing={rentout.pricing} />

      <div className="rounded-xl border border-black/5 p-4">
        <h3 className="mb-3 text-sm font-semibold text-ink">Record payment</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">Purpose</span>
            <select className={inputClass} value={purpose} onChange={(e) => setPurpose(e.target.value as typeof purpose)}>
              <option value="payment">Payment</option>
              <option value="deposit">Deposit</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">Amount</span>
            <input type="number" className={`${inputClass} w-32`} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">Mode</span>
            <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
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
            onClick={addPayment}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
          >
            Add payment
          </button>

          <button
            type="button"
            onClick={() => setRefundOpen((v) => !v)}
            className="ml-auto rounded-lg border border-coral px-4 py-2 text-sm font-medium text-coral hover:bg-coral/5"
          >
            Issue refund
          </button>
        </div>

        {refundOpen && (
          <div className="mt-4 flex flex-wrap items-end gap-2 rounded-lg border border-coral/20 bg-coral/5 p-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-muted">Refund amount</span>
              <input type="number" className={`${inputClass} w-32`} value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted">
              <input type="checkbox" checked={refundIsDeposit} onChange={(e) => setRefundIsDeposit(e.target.checked)} />
              Deposit refund
            </label>
            <button
              type="button"
              disabled={!refundAmount}
              onClick={() => setConfirmRefund(true)}
              className="rounded-lg bg-coral px-4 py-2 text-sm font-medium text-white hover:bg-coral/90 disabled:opacity-50"
            >
              Submit refund
            </button>
          </div>
        )}
      </div>

      {confirmRefund && (
        <ConfirmDialog
          title="Refund this rentout?"
          message='Making this refund will cancel this order. The status will move to "Pending Cancel" and can be undone shortly after.'
          confirmLabel="Confirm refund"
          onConfirm={submitRefund}
          onCancel={() => setConfirmRefund(false)}
        />
      )}

      {undoState && (
        <UndoBanner
          message="Refund recorded — order moved to Pending Cancel."
          onUndo={async () => {
            await undoRefund.mutateAsync(undoState.paymentId);
            setUndoState(null);
            refetch();
          }}
          onDismiss={() => setUndoState(null)}
        />
      )}
    </div>
  );
}
