import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PRODUCT, rupeesInWords, stateName, type SubscriptionInvoiceDTO } from "@aeoncare/shared";
import { api } from "../../lib/api.js";

const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * Printable GST invoice for a RentDesk subscription payment. Opened from Settings → Billing (the
 * business's own invoices) or the product admin page (any invoice: `admin`).
 */
export function InvoicePage({ admin = false }: { admin?: boolean }) {
  const { id } = useParams();
  const { data: inv, error } = useQuery({
    queryKey: ["invoice", admin ? "admin" : "own", id],
    queryFn: () => api.get<SubscriptionInvoiceDTO>(admin ? `/platform/invoices/${id}` : `/billing/invoices/${id}`),
    enabled: !!id,
  });

  useEffect(() => {
    if (inv) document.title = `Invoice ${inv.number}`;
  }, [inv]);

  if (error) return <p className="p-10 text-center text-sm text-coral">This invoice could not be found.</p>;
  if (!inv) return <p className="p-10 text-center text-sm text-muted">Loading invoice…</p>;

  const s = inv.seller;
  const gst = inv.gstRate > 0;
  const igst = inv.igstPaise > 0;
  const half = inv.gstRate / 2;
  const sellerState = stateName(s.stateCode);

  return (
    <div className="min-h-screen bg-background py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between gap-2 px-3 print:hidden">
        <Link to={admin ? "/platform" : "/settings/billing"} className="text-sm font-medium text-primary hover:underline">
          ← Back to {admin ? "admin" : "billing"}
        </Link>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
          Print / Save as PDF
        </button>
      </div>

      <article className="mx-auto max-w-3xl rounded-xl border border-line bg-surface p-4 sm:p-10 text-sm text-ink print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-primary pb-5">
          <div className="max-w-sm text-xs leading-relaxed text-muted">
            <p className="text-lg font-bold leading-tight text-ink">{s.legalName}</p>
            <p className="whitespace-pre-line">{s.address}</p>
            {s.gstin ? <p className="font-semibold text-ink">GSTIN {s.gstin}</p> : null}
            <p>
              State: {sellerState} ({s.stateCode})
            </p>
            <p>{s.email}</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold uppercase tracking-wide text-primary">{gst ? "Tax invoice" : "Invoice"}</p>
            <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-xs">
              <dt className="text-muted">Invoice no.</dt>
              <dd className="num font-semibold">{inv.number}</dd>
              <dt className="text-muted">Invoice date</dt>
              <dd className="num">{date(inv.issuedAt)}</dd>
              <dt className="text-muted">Place of supply</dt>
              <dd>{inv.placeOfSupply}</dd>
              {gst ? (
                <>
                  <dt className="text-muted">Reverse charge</dt>
                  <dd>No</dd>
                </>
              ) : null}
            </dl>
          </div>
        </header>

        <section className="mt-5 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bill to</p>
            <p className="mt-1 font-semibold">{inv.buyer.name}</p>
            {inv.buyer.address ? <p className="whitespace-pre-line text-xs text-muted">{inv.buyer.address}</p> : null}
            {inv.buyer.gstin ? <p className="text-xs font-semibold">GSTIN {inv.buyer.gstin}</p> : <p className="text-xs text-muted">Unregistered (no GSTIN)</p>}
            {inv.buyer.email ? <p className="text-xs text-muted">{inv.buyer.email}</p> : null}
          </div>
          <div className="sm:text-right print:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Payment</p>
            <p className="mt-1 font-semibold text-sage">Paid</p>
            <p className="text-xs text-muted">Online via Razorpay</p>
            <p className="num text-xs text-muted">Ref. {inv.paymentId}</p>
          </div>
        </section>

        <table className="mt-6 w-full text-xs">
          <thead>
            <tr className="border-y border-line bg-tablehead text-left font-semibold text-slate-600 print:bg-transparent">
              <th className="px-2 py-2">#</th>
              <th className="px-2 py-2">Description</th>
              <th className="px-2 py-2">SAC</th>
              <th className="px-2 py-2 text-right">Qty</th>
              <th className="px-2 py-2 text-right">{gst ? "Taxable value" : "Amount"}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line align-top">
              <td className="px-2 py-2.5">1</td>
              <td className="px-2 py-2.5">{inv.description}</td>
              <td className="num px-2 py-2.5">{inv.sac}</td>
              <td className="num px-2 py-2.5 text-right">1</td>
              <td className="num px-2 py-2.5 text-right">{money(inv.taxablePaise)}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <dl className="grid w-72 grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs">
            {gst ? (
              <>
                <dt className="text-muted">Taxable value</dt>
                <dd className="num text-right">{money(inv.taxablePaise)}</dd>
                {igst ? (
                  <>
                    <dt className="text-muted">IGST @ {inv.gstRate}%</dt>
                    <dd className="num text-right">{money(inv.igstPaise)}</dd>
                  </>
                ) : (
                  <>
                    <dt className="text-muted">CGST @ {half}%</dt>
                    <dd className="num text-right">{money(inv.cgstPaise)}</dd>
                    <dt className="text-muted">SGST @ {half}%</dt>
                    <dd className="num text-right">{money(inv.sgstPaise)}</dd>
                  </>
                )}
              </>
            ) : null}
            <dt className="border-t border-line pt-2 text-sm font-bold">Total</dt>
            <dd className="num border-t border-line pt-2 text-right text-sm font-bold">{money(inv.totalPaise)}</dd>
          </dl>
        </div>
        <p className="mt-3 text-xs">
          <span className="text-muted">Amount in words: </span>
          <span className="font-medium">{rupeesInWords(inv.totalPaise)}</span>
        </p>

        <footer className="mt-10 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
          {gst ? null : <p>The supplier is not registered under GST, so no GST is charged on this invoice.</p>}
          <p>
            This is a computer-generated invoice for a {PRODUCT.name} subscription and does not need a signature. Questions? Write to {s.email}.
          </p>
        </footer>
      </article>
    </div>
  );
}
