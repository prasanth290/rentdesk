import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PAYMENT_MODES, PAYMENT_PURPOSES } from "@aeoncare/shared";
import { formatCentsINR, formatDDMMYYYY } from "@aeoncare/shared";
import { Header } from "../../components/layout/Header.js";
import { usePayments } from "../../hooks/useRentouts.js";
import { TableCard, usePagination } from "../../components/table/TableCard.js";

const PURPOSE_LABEL: Record<string, string> = {
  deposit: "Deposit",
  payment: "Payment",
  deposit_refund: "Deposit refund",
  refund: "Refund",
};

export function PaymentsPage() {
  const navigate = useNavigate();
  const [purpose, setPurpose] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<string | undefined>(undefined);
  const [q, setQ] = useState("");

  const { data: payments = [], isLoading } = usePayments({ purpose, mode, q: q || undefined });

  const pg = usePagination(payments, 50);

  const total = payments.reduce((s, p) => {
    const signed = p.paymentPurpose === "refund" || p.paymentPurpose === "deposit_refund" ? -p.amountCents : p.amountCents;
    return s + signed;
  }, 0);

  return (
    <>
      <Header title="Payments" subtitle="Every payment across all rentouts" />

      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input
          type="search"
          placeholder="Search by rent number, reference, notes..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-72 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
        />
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={purpose ?? ""}
          onChange={(e) => setPurpose(e.target.value || undefined)}
        >
          <option value="">All purposes</option>
          {PAYMENT_PURPOSES.map((p) => (
            <option key={p} value={p}>
              {PURPOSE_LABEL[p]}
            </option>
          ))}
        </select>
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={mode ?? ""}
          onChange={(e) => setMode(e.target.value || undefined)}
        >
          <option value="">All modes</option>
          {PAYMENT_MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading payments…</p>
      ) : payments.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No payments match the current filters.</p>
      ) : (
        <TableCard pagination={pg} hasTotals>
          <table className="w-full min-w-[1000px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Rent number</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Amount</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Payment date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Paid by</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Purpose</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Mode</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Reference</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Notes</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((p) => {
                const isRefund = p.paymentPurpose === "refund" || p.paymentPurpose === "deposit_refund";
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="border-b border-line px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => navigate(p.rentoutId.startsWith("Q") ? `/quotations/${p.rentoutId}` : `/rentouts/${p.rentoutId}`)}
                        className="font-medium text-primary hover:underline"
                      >
                        {p.rentoutId}
                      </button>
                    </td>
                    <td className={`num border-b border-line px-3 py-2.5 font-medium ${isRefund ? "text-coral" : "text-ink"}`}>
                      {isRefund ? "− " : ""}
                      {formatCentsINR(p.amountCents)}
                    </td>
                    <td className="num border-b border-line px-3 py-2.5">{formatDDMMYYYY(p.paymentDate)}</td>
                    <td className="border-b border-line px-3 py-2.5 text-muted">{p.paidBy ?? "—"}</td>
                    <td className="border-b border-line px-3 py-2.5 text-ink">{PURPOSE_LABEL[p.paymentPurpose]}</td>
                    <td className="border-b border-line px-3 py-2.5 text-muted">{p.paymentMode}</td>
                    <td className="border-b border-line px-3 py-2.5 text-muted">{p.referenceNumber ?? "—"}</td>
                    <td className="max-w-[200px] whitespace-normal border-b border-line px-3 py-2.5 text-muted">{p.notes ?? "—"}</td>
                    <td className="border-b border-line px-3 py-2.5">
                      {p.receiptFileUrl ? (
                        <a href={p.receiptFileUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                          View
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {pg.showTotal ? (
            <tfoot>
              <tr className="text-sm font-semibold text-ink">
                <td className="border-t border-black/10 px-3 py-2 text-right text-xs uppercase tracking-wide text-muted">Net total</td>
                <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(total)}</td>
                <td colSpan={7} className="border-t border-black/10 px-3 py-2" />
              </tr>
            </tfoot>
            ) : null}
          </table>
        </TableCard>
      )}
    </>
  );
}
