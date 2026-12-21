import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatCentsINR, formatDDMMYYYY, type DocumentSettingsDTO, type PaymentDTO, formatDateTime } from "@aeoncare/shared";
import { DOCUMENT_SETTINGS_KEY } from "../Settings/DocumentSettingsPage.js";
import { api } from "../../lib/api.js";
import { useRentout } from "../../hooks/useRentouts.js";
import { MODE_LABEL, PURPOSE_LABEL } from "./PaymentsPage.js";
import { useAuth } from "../../state/authStore.js";
import { OrgLogo } from "../../components/OrgLogo.js";

/** Printable receipt for one payment, opened in its own tab without the app chrome. */
export function PaymentReceiptPage() {
  const { paymentId } = useParams();
  const org = useAuth().me?.organization;
  const { data: payment, error } = useQuery({
    queryKey: ["payment", paymentId],
    queryFn: () => api.get<PaymentDTO>(`/payments/${paymentId}`),
    enabled: !!paymentId,
  });
  const { data: rentout } = useRentout(payment?.rentoutId);
  const { data: settings } = useQuery({ queryKey: DOCUMENT_SETTINGS_KEY, queryFn: () => api.get<DocumentSettingsDTO>("/settings/documents") });

  useEffect(() => {
    if (payment) document.title = `Receipt ${payment.rentoutId}-${payment.id}`;
  }, [payment]);

  if (error) return <p className="p-10 text-center text-sm text-coral">This payment could not be found.</p>;
  if (!payment || !rentout) return <p className="p-10 text-center text-sm text-muted">Loading receipt…</p>;

  const refund = payment.paymentPurpose === "refund" || payment.paymentPurpose === "deposit_refund";
  const rows: [string, string][] = [
    ["Order number", payment.rentoutId],
    ["Customer", rentout.customerName + (rentout.customerMobile ? ` · ${rentout.customerMobile}` : "")],
    ["Rental period", `${formatDateTime(rentout.rentFrom, rentout.rentFromTime)} – ${formatDateTime(rentout.rentTo, rentout.rentToTime)}`],
    ["Payment purpose", PURPOSE_LABEL[payment.paymentPurpose]],
    ["Payment date", formatDDMMYYYY(payment.paymentDate)],
    ["Payment mode", MODE_LABEL[payment.paymentMode] ?? payment.paymentMode],
    ...(payment.paidBy ? ([["Paid by", payment.paidBy]] as [string, string][]) : []),
    ...(payment.referenceNumber ? ([["Reference number", payment.referenceNumber]] as [string, string][]) : []),
    ...(payment.notes ? ([["Notes", payment.notes]] as [string, string][]) : []),
  ];

  return (
    <div className="min-h-screen bg-background py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-2xl justify-end gap-2 print:hidden">
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
          Print / Save as PDF
        </button>
      </div>
      <article className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-4 sm:p-10 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between border-b-2 border-primary pb-5">
          <div className="flex items-start gap-3">
            <OrgLogo name={org?.name ?? ""} logoUrl={org?.logoUrl} size={48} />
            <div className="text-xs leading-relaxed text-muted">
              <p className="text-lg font-bold leading-tight text-ink">{org?.name}</p>
              {rentout.branchName ? <p>{rentout.branchName}</p> : null}
              {org?.address ? <p className="max-w-xs">{org.address}</p> : null}
              {org?.phone || org?.email ? <p>{[org?.phone, org?.email].filter(Boolean).join(" · ")}</p> : null}
              {org?.gstNumber ? <p>GSTIN {org.gstNumber}</p> : null}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold uppercase tracking-wide text-primary">{refund ? "Refund voucher" : "Payment receipt"}</p>
            <p className="num mt-1 text-xs text-muted">
              No. {payment.rentoutId}-{String(payment.id).padStart(4, "0")}
            </p>
          </div>
        </header>

        <div className="my-6 rounded-lg bg-primary-soft px-5 py-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{refund ? "Amount refunded" : "Amount received"}</p>
          <p className="num mt-1 text-3xl font-bold text-ink">{formatCentsINR(payment.amountCents)}</p>
        </div>

        <dl className="divide-y divide-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6 py-2.5">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 grid grid-cols-3 gap-3 rounded-lg border border-line p-4 text-center text-sm">
          <div>
            <p className="text-xs text-muted">Grand total</p>
            <p className="num font-bold text-ink">{formatCentsINR(rentout.pricing?.grandTotalCents ?? 0)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Paid to date</p>
            <p className="num font-bold text-ink">{formatCentsINR(rentout.paid)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Balance</p>
            <p className="num font-bold text-ink">{formatCentsINR(rentout.rentBalanceOrRefund)}</p>
          </div>
        </div>

        {settings?.termsReceipt ? <p className="mt-6 whitespace-pre-line text-xs leading-relaxed text-slate-600">{settings.termsReceipt}</p> : null}

        <footer className="mt-14 flex items-end justify-between text-xs text-muted">
          <p>Generated {formatDDMMYYYY(new Date())}{payment.createdByName ? ` · recorded by ${payment.createdByName}` : ""}</p>
          <p className="border-t border-slate-400 px-8 pt-1">Authorised signature</p>
        </footer>
      </article>
    </div>
  );
}
