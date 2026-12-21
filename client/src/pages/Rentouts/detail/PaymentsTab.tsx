import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { PAYMENT_MODES, PAYMENT_MODE_LABELS, formatCentsINR, formatDDMMYYYY, todayISO, type PaymentMode, type RentoutDTO } from "@aeoncare/shared";
import { ConfirmDialog } from "../../../components/ConfirmDialog.js";
import { UndoBanner } from "../../../components/UndoBanner.js";
import { FloatInput, FloatTextarea, btn } from "../../../components/form/Float.js";
import { PricingPanel } from "../../shared/PricingPanel.js";
import { useAuth } from "../../../state/authStore.js";
import { usePayments, useRecordRefund, useUndoRefund, useRentout } from "../../../hooks/useRentouts.js";
import { useCollect } from "../../../hooks/useRentoutFlow.js";

const PURPOSE_LABEL: Record<string, string> = { payment: "Rent payment", deposit: "Deposit", refund: "Refund", deposit_refund: "Deposit refund" };
const rupees = (cents: number) => (cents > 0 ? String(cents / 100) : "");
const cents = (s: string) => Math.round((Number(s) || 0) * 100);

function Row({ label, value, strong, tone }: { label: string; value: number; strong?: boolean; tone?: "due" | "ok" }) {
  return (
    <div className={clsx("flex items-center justify-between px-4 py-2 text-sm", tone === "due" && "rounded-lg bg-coral/10", tone === "ok" && "rounded-lg bg-sage/10")}>
      <span className={strong ? "font-semibold text-ink" : "text-muted"}>{label}</span>
      <span className={clsx("num", strong ? "font-semibold text-ink" : "text-ink", tone === "due" && "text-coral", tone === "ok" && "text-sage")}>{formatCentsINR(value)}</span>
    </div>
  );
}

export function PaymentsTab({ rentout }: { rentout: RentoutDTO }) {
  const { can } = useAuth();
  const isRentout = rentout.type === "rentout";
  const open = !["Cancelled", "Pending Cancel"].includes(rentout.status);
  const canCollect = isRentout && open && can("payments.record");

  const collect = useCollect(rentout.id);
  const recordRefund = useRecordRefund(rentout.id);
  const undoRefund = useUndoRefund(rentout.id);
  const { refetch } = useRentout(rentout.id);
  const { data: history = [] } = usePayments({ rentoutId: rentout.id });

  const grand = rentout.pricing?.grandTotalCents ?? 0;
  const depositTotal = rentout.pricing?.depositTotalCents ?? 0;
  const balance = rentout.rentBalanceOrRefund;
  const depositDue = Math.max(0, depositTotal - rentout.deposited);

  const [takePayment, setTakePayment] = useState(true);
  const [takeDeposit, setTakeDeposit] = useState(depositDue > 0);
  const [payAmount, setPayAmount] = useState(rupees(Math.max(0, balance)));
  const [depAmount, setDepAmount] = useState(rupees(depositDue));
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [date, setDate] = useState(todayISO());
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundIsDeposit, setRefundIsDeposit] = useState(false);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const [undoState, setUndoState] = useState<{ paymentId: number } | null>(null);

  if (!rentout.pricing) return null;

  const toCollect = (takePayment ? cents(payAmount) : 0) + (takeDeposit ? cents(depAmount) : 0);

  async function submit() {
    setError(null);
    setDone(null);
    if (!toCollect) return setError("Enter an amount to collect.");
    try {
      await collect.mutateAsync({
        payload: {
          paymentCents: takePayment ? cents(payAmount) : 0,
          depositCents: takeDeposit ? cents(depAmount) : 0,
          paymentMode: mode,
          paymentDate: date,
          referenceNumber: reference || null,
          notes: note || null,
        },
        receipt,
      });
      setDone(`${formatCentsINR(toCollect)} recorded.`);
      setPayAmount("");
      setDepAmount("");
      setReference("");
      setNote("");
      setReceipt(null);
      setTakeDeposit(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record the payment.");
    }
  }

  async function submitRefund() {
    setConfirmRefund(false);
    const result = await recordRefund.mutateAsync({
      amountCents: cents(refundAmount),
      paymentDate: todayISO(),
      paymentMode: mode,
      isDepositRefund: refundIsDeposit,
    });
    setRefundOpen(false);
    setRefundAmount("");
    setUndoState({ paymentId: result.id });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="flex flex-col gap-4 rounded-xl border border-line p-4">
        <h3 className="text-sm font-semibold text-ink">Bill</h3>
        <PricingPanel rentoutId={rentout.id} pricing={rentout.pricing} />
        <div className="flex flex-col gap-1 border-t border-line pt-3">
          <p className="px-4 text-xs font-semibold uppercase tracking-wide text-muted">Settlement</p>
          <Row label="Grand total" value={grand} strong />
          <Row label="Paid so far" value={rentout.paid} />
          {balance >= 0 ? <Row label="Balance due" value={balance} strong tone={balance > 0 ? "due" : "ok"} /> : <Row label="Refund due to customer" value={-balance} strong tone="ok" />}
          <p className="mt-2 px-4 text-xs font-semibold uppercase tracking-wide text-muted">Deposit</p>
          <Row label="Deposit to collect" value={depositTotal} />
          <Row label="Deposit received" value={rentout.deposited} strong tone={depositDue > 0 ? "due" : rentout.deposited > 0 ? "ok" : undefined} />
        </div>
      </section>

      <div className="flex flex-col gap-4">
        {canCollect ? (
          <section className="flex flex-col gap-3 rounded-xl border border-line p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Record a payment</h3>
              <span className="text-xs text-muted">Tick both to take them together</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { on: takePayment, set: setTakePayment, label: "Rent payment", value: payAmount, change: setPayAmount, hint: balance > 0 ? `Balance ${formatCentsINR(balance)}` : "Nothing due" },
                { on: takeDeposit, set: setTakeDeposit, label: "Deposit", value: depAmount, change: setDepAmount, hint: depositDue > 0 ? `Still to collect ${formatCentsINR(depositDue)}` : "Deposit received" },
              ].map((t) => (
                <div key={t.label} className={clsx("rounded-lg border p-3", t.on ? "border-primary bg-primary-soft/40" : "border-line")}>
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                    <input type="checkbox" checked={t.on} onChange={(e) => t.set(e.target.checked)} className="h-4 w-4 accent-primary" />
                    {t.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={!t.on}
                    value={t.value}
                    onChange={(e) => t.change(e.target.value)}
                    placeholder="₹ 0"
                    aria-label={`${t.label} amount`}
                    className="num mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                  <p className="mt-1 text-xs text-muted">{t.hint}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Payment type">
              {PAYMENT_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={clsx("rounded-full border px-3 py-1 text-sm", mode === m ? "border-primary bg-primary text-white" : "border-line text-ink hover:bg-background")}
                >
                  {PAYMENT_MODE_LABELS[m]}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FloatInput label="Payment date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
              <FloatInput label="Reference number" value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} />
            </div>
            <FloatTextarea label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
            <label className="flex items-center gap-2 text-sm text-muted">
              Receipt / proof
              <input type="file" accept="image/*,application/pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className="text-xs" />
            </label>

            <div className="flex items-center justify-between rounded-lg bg-background px-3 py-2 text-sm">
              <span className="text-muted">Total to collect</span>
              <span className="num text-base font-semibold text-ink">{formatCentsINR(toCollect)}</span>
            </div>
            {error ? <p className="text-sm text-coral">{error}</p> : null}
            {done ? <p className="text-sm text-sage">{done}</p> : null}
            <button type="button" disabled={!toCollect || collect.isPending} onClick={submit} className={clsx(btn.green, "justify-center")}>
              {collect.isPending ? "Saving…" : takePayment && takeDeposit ? "Record payment + deposit" : takeDeposit ? "Record deposit" : "Record payment"}
            </button>
          </section>
        ) : !isRentout ? (
          <p className="rounded-xl border border-line p-4 text-sm text-muted">Payments are taken once the quotation becomes a rentout.</p>
        ) : null}

        <section className="rounded-xl border border-line">
          <h3 className="border-b border-line px-4 py-2.5 text-sm font-semibold text-ink">Payment history</h3>
          {!history.length ? (
            <p className="px-4 py-3 text-sm text-muted">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {history.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                  <span className="w-24 text-xs text-muted">{formatDDMMYYYY(p.paymentDate)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium text-ink">{PURPOSE_LABEL[p.paymentPurpose] ?? p.paymentPurpose}</span>
                    <span className="ml-2 text-xs text-muted">
                      {PAYMENT_MODE_LABELS[p.paymentMode] ?? p.paymentMode}
                      {p.referenceNumber ? ` · ${p.referenceNumber}` : ""}
                    </span>
                  </span>
                  <span className={clsx("num font-semibold", p.paymentPurpose.includes("refund") ? "text-coral" : "text-ink")}>
                    {p.paymentPurpose.includes("refund") ? "− " : ""}
                    {formatCentsINR(p.amountCents)}
                  </span>
                  {p.receiptFileUrl ? (
                    <a href={p.receiptFileUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                      Proof
                    </a>
                  ) : null}
                  <Link to={`/payments/${p.id}/receipt`} className="text-xs font-medium text-primary hover:underline">
                    Receipt
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {isRentout && open && can("rentals.cancel") ? (
          <section className="rounded-xl border border-coral/30 p-4">
            <button type="button" onClick={() => setRefundOpen((v) => !v)} className="text-sm font-medium text-coral hover:underline">
              {refundOpen ? "Hide refund" : "Issue a refund…"}
            </button>
            {refundOpen ? (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <FloatInput label="Refund amount" type="number" min={0} className="w-40" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
                <label className="flex items-center gap-1.5 pb-2 text-xs text-muted">
                  <input type="checkbox" checked={refundIsDeposit} onChange={(e) => setRefundIsDeposit(e.target.checked)} />
                  Deposit refund
                </label>
                <button type="button" disabled={!cents(refundAmount)} onClick={() => setConfirmRefund(true)} className="rounded-lg bg-coral px-4 py-2 text-sm font-medium text-white hover:bg-coral/90 disabled:opacity-50">
                  Submit refund
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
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
