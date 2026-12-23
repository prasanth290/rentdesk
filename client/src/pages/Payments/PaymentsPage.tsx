import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { PAYMENT_MODES, PAYMENT_PURPOSES, STATUS_COLORS, formatCentsINR, formatDDMMYYYY, type PaymentDTO, isQuotationId } from "@aeoncare/shared";
import { EmptyState, TableSkeleton } from "../../components/Placeholders.js";
import { Header } from "../../components/layout/Header.js";
import { Dropdown, IconButton } from "../../components/Dropdown.js";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { Modal } from "../../components/Modal.js";
import { FloatInput, FloatSelect, btn } from "../../components/form/Float.js";
import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useAuth } from "../../state/authStore.js";
import { ActionButton, DeleteIcon, EditIcon, ReceiptIcon, downloadCsv } from "../../components/table/RowActions.js";
import { useDeletePayment, usePayments, useUpdatePayment } from "../../hooks/useRentouts.js";

export const PURPOSE_LABEL: Record<string, string> = {
  deposit: "Deposit",
  payment: "Payment",
  deposit_refund: "Deposit refund",
  refund: "Excess pay refund",
};

export const MODE_LABEL: Record<string, string> = {
  cash: "Cash",
  upi: "By UPI",
  bank_transfer: "Bank transfer",
  cheque: "Cheque",
  other: "Other",
};

const isRefund = (p: PaymentDTO) => p.paymentPurpose === "refund" || p.paymentPurpose === "deposit_refund";
const signed = (p: PaymentDTO) => (isRefund(p) ? -p.amountCents : p.amountCents);
const isLocked = (p: PaymentDTO) => isRefund(p) || p.rentoutStatus === "Completed" || p.rentoutStatus === "Cancelled";

function lockReason(p: PaymentDTO) {
  if (isRefund(p)) return "Refunds are changed from the order (Undo)";
  return `Order is ${p.rentoutStatus?.toLowerCase()}; its payments are locked`;
}

function EditPaymentModal({ payment, onClose }: { payment: PaymentDTO; onClose: () => void }) {
  const update = useUpdatePayment();
  const [amount, setAmount] = useState((payment.amountCents / 100).toString());
  const [date, setDate] = useState(payment.paymentDate.slice(0, 10));
  const [paidBy, setPaidBy] = useState(payment.paidBy ?? "");
  const [mode, setMode] = useState(payment.paymentMode);
  const [reference, setReference] = useState(payment.referenceNumber ?? "");
  const [notes, setNotes] = useState(payment.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    const cents = Math.round(Number(amount) * 100);
    if (!cents || cents <= 0) return setError("Enter an amount above zero.");
    try {
      await update.mutateAsync({
        id: payment.id,
        amountCents: cents,
        paymentDate: date,
        paidBy: paidBy || null,
        paymentMode: mode,
        referenceNumber: reference || null,
        notes: notes || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the payment.");
    }
  }

  return (
    <Modal title={`Edit ${PURPOSE_LABEL[payment.paymentPurpose].toLowerCase()} · ${payment.rentoutId}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 pt-2">
        <FloatInput label="Amount" required type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <FloatInput label="Payment date" required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <FloatInput label="Paid by" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} />
        <FloatSelect label="Payment mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          {PAYMENT_MODES.map((m) => (
            <option key={m} value={m}>
              {MODE_LABEL[m] ?? m}
            </option>
          ))}
        </FloatSelect>
        <FloatInput label="Reference number" className="col-span-2" value={reference} onChange={(e) => setReference(e.target.value)} />
        <FloatInput label="Notes" className="col-span-2" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={btn.ghost}>
          Cancel
        </button>
        <button type="button" onClick={save} disabled={update.isPending} className={btn.primary}>
          {update.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

const th = "whitespace-nowrap border-b border-line bg-tablehead px-3 py-3";
const td = "whitespace-nowrap border-b border-line px-3 py-2";

export function PaymentsPage() {
  const { can } = useAuth();
  const canModify = can("payments.modify");
  const [purpose, setPurpose] = useState("");
  const [mode, setMode] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<PaymentDTO | null>(null);
  const [deleting, setDeleting] = useState<PaymentDTO | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const del = useDeletePayment();

  const { data: payments = [], isLoading } = usePayments({ purpose: purpose || undefined, mode: mode || undefined, q: q || undefined });
  const pg = usePagination(payments, 50);
  const total = payments.reduce((s, p) => s + signed(p), 0);
  const pageTotal = pg.pageItems.reduce((s, p) => s + signed(p), 0);
  const filtered = !!(purpose || mode);

  return (
    <>
      <Header title="Payments" subtitle="Every payment across all rentouts" />

      <div className="mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <FloatInput label="Search order, reference or notes" type="search" className="w-full sm:w-80" value={q} onChange={(e) => setQ(e.target.value)} />
        {filtered ? (
          <span className="flex items-center gap-2 text-xs">
            {purpose ? <span className="rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary">{PURPOSE_LABEL[purpose]}</span> : null}
            {mode ? <span className="rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary">{MODE_LABEL[mode]}</span> : null}
            <button type="button" onClick={() => (setPurpose(""), setMode(""))} className="font-semibold text-primary hover:underline">
              Clear
            </button>
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <IconButton
            title="Export to CSV"
            tone="green"
            onClick={() => {
              const rows = [
                ["Order number", "Amount", "Payment purpose", "Payment date", "Paid by", "Notes", "Reference number", "Payment mode"],
                ...payments.map((p) => [p.rentoutId, (signed(p) / 100).toFixed(2), PURPOSE_LABEL[p.paymentPurpose], formatDDMMYYYY(p.paymentDate), p.paidBy ?? "", p.notes ?? "", p.referenceNumber ?? "", MODE_LABEL[p.paymentMode] ?? p.paymentMode]),
              ];
              downloadCsv("payments.csv", rows);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
          </IconButton>
          <Dropdown
            align="right"
            title="Filters"
            panelClassName="w-64 p-3"
            trigger={() => (
              <IconButton title="Filters">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M4 6h16M7 12h10M10 18h4" />
                </svg>
              </IconButton>
            )}
          >
            <div className="flex flex-col gap-4 pt-2">
              <FloatSelect label="Payment purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                <option value="" />
                {PAYMENT_PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {PURPOSE_LABEL[p]}
                  </option>
                ))}
              </FloatSelect>
              <FloatSelect label="Payment mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="" />
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABEL[m] ?? m}
                  </option>
                ))}
              </FloatSelect>
            </div>
          </Dropdown>
        </div>
      </div>

      {actionError ? <p className="mx-3 mt-3 rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{actionError}</p> : null}

      {isLoading ? (
        <TableSkeleton cols={6} label="Loading payments" />
      ) : payments.length === 0 ? (
        filtered || q ? (
          <EmptyState title="No payments match" body="Try another search, or clear the filters." onClear={() => (setPurpose(""), setMode(""), setQ(""))} />
        ) : (
          <EmptyState title="No payments yet" body="Payments you record on an order's Payments tab appear here, across all orders." />
        )
      ) : (
        <TableCard pagination={pg} hasTotals>
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className={th}>Order number</th>
                <th className={`${th} text-right`}>Amount</th>
                <th className={`${th} text-center`}>Payment purpose</th>
                <th className={th}>Payment date</th>
                <th className={th}>Paid by</th>
                <th className={th}>Notes</th>
                <th className={th}>Reference number</th>
                <th className={`${th} text-center`}>Payment mode</th>
                <th className={`${th} text-center`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((p) => {
                const locked = isLocked(p);
                const color = p.rentoutStatus ? STATUS_COLORS[p.rentoutStatus] : "#9CA3AF";
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className={td}>
                      <Link to={`${isQuotationId(p.rentoutId) ? "/quotations" : "/rentouts"}/${p.rentoutId}`} className="font-semibold text-primary hover:underline">
                        {p.rentoutId}
                      </Link>
                      {p.rentoutStatus ? (
                        <span className="mt-0.5 flex items-center gap-1 text-[11px]" style={{ color }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
                          {p.rentoutStatus}
                        </span>
                      ) : null}
                    </td>
                    <td className={`${td} num text-right font-bold ${isRefund(p) ? "text-coral" : "text-ink"}`}>
                      {isRefund(p) ? "− " : ""}
                      {formatCentsINR(p.amountCents)}
                    </td>
                    <td className={`${td} text-center text-slate-700`}>{PURPOSE_LABEL[p.paymentPurpose]}</td>
                    <td className={`${td} num text-slate-700`}>{formatDDMMYYYY(p.paymentDate)}</td>
                    <td className={`${td} text-slate-700`}>{p.paidBy ?? "—"}</td>
                    <td className={`${td} max-w-[220px] truncate text-slate-600`} title={p.notes ?? undefined}>
                      {p.notes ?? ""}
                    </td>
                    <td className={`${td} num text-slate-700`}>{p.referenceNumber ?? ""}</td>
                    <td className={`${td} text-center text-slate-700`}>{MODE_LABEL[p.paymentMode] ?? p.paymentMode}</td>
                    <td className={td}>
                      <div className="flex items-center justify-center gap-1.5">
                        <ActionButton title="Receipt (print / PDF)" tone="neutral" onClick={() => window.open(`/payments/${p.id}/receipt`, "_blank")}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="M6 3h9l3 3v15H6Z" />
                            <path d="M9 13h6M9 17h4" />
                          </svg>
                        </ActionButton>
                        {canModify ? (<>
                        <ActionButton title={locked ? lockReason(p) : "Edit payment"} tone="neutral" disabled={locked} onClick={() => setEditing(p)}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25Zm17.7-10.2a1 1 0 0 0 0-1.42l-2.33-2.33a1 1 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.83-1.83Z" />
                          </svg>
                        </ActionButton>
                        <ActionButton title={locked ? lockReason(p) : "Delete payment"} tone="red" disabled={locked} onClick={() => setDeleting(p)}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
                          </svg>
                        </ActionButton>
                        </>) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {pg.showTotal ? (
              <tfoot className="font-bold text-ink">
                <tr>
                  <td className="border-t border-line bg-tablehead px-3 py-2.5">Page total</td>
                  <td className="num border-t border-line bg-tablehead px-3 py-2.5 text-right">{formatCentsINR(pageTotal)}</td>
                  <td colSpan={7} className="border-t border-line bg-tablehead" />
                </tr>
                {pg.pageCount > 1 ? (
                  <tr>
                    <td className="bg-tablehead px-3 py-2.5">Net total</td>
                    <td className="num bg-tablehead px-3 py-2.5 text-right">{formatCentsINR(total)}</td>
                    <td colSpan={7} className="bg-tablehead" />
                  </tr>
                ) : null}
              </tfoot>
            ) : null}
          </table>
        </TableCard>
      )}

      {editing ? <EditPaymentModal payment={editing} onClose={() => setEditing(null)} /> : null}
      {deleting ? (
        <ConfirmDialog
          title={`Delete this ${PURPOSE_LABEL[deleting.paymentPurpose].toLowerCase()}?`}
          message={`${formatCentsINR(deleting.amountCents)} on ${formatDDMMYYYY(deleting.paymentDate)} for ${deleting.rentoutId} will be removed and the order's balance recalculated. This can't be undone.`}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const target = deleting;
            setDeleting(null);
            setActionError(null);
            try {
              await del.mutateAsync(target.id);
            } catch (err) {
              setActionError(err instanceof Error ? err.message : "Could not delete the payment.");
            }
          }}
        />
      ) : null}
    </>
  );
}
