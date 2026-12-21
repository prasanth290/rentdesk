import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { computePricing, formatDDMMYYYY, rupeesInWords, type DocumentSettingsDTO, formatDateTime } from "@aeoncare/shared";
import { api } from "../../lib/api.js";
import { useRentout } from "../../hooks/useRentouts.js";
import { useCustomer } from "../../hooks/useCustomers.js";
import { useAuth } from "../../state/authStore.js";
import { OrgLogo } from "../../components/OrgLogo.js";
import { DOCUMENT_SETTINGS_KEY } from "../Settings/DocumentSettingsPage.js";

/** Documents always show paise, so printed lines add up exactly to the total. */
const formatCentsINR = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (bp: number) => `${(bp / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%`;

/** Printable quotation or rentout invoice, opened in its own page without the app chrome. */
export function OrderPrintPage() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const org = useAuth().me?.organization;
  const { data: r, error } = useRentout(id);
  const { data: customer } = useCustomer(r?.customerId);
  const { data: settings } = useQuery({
    queryKey: DOCUMENT_SETTINGS_KEY,
    queryFn: () => api.get<DocumentSettingsDTO>("/settings/documents"),
  });

  const quotation = r?.type === "quotation";
  const p = r?.pricing;
  const gstCharged = !!p?.gstEnabled && (p?.gstPercentBasisPoints ?? 0) > 0;
  const title = quotation ? "Quotation" : gstCharged && org?.gstNumber ? "Tax invoice" : "Invoice";

  useEffect(() => {
    if (r) document.title = `${title} ${r.id}`;
  }, [r, title]);

  if (error) return <p className="p-10 text-center text-sm text-coral">This order could not be found.</p>;
  if (!r || !settings) return <p className="p-10 text-center text-sm text-muted">Loading…</p>;

  const calc = p
    ? computePricing({
        rentAmountCents: p.rentAmountCents,
        discountType: p.discountType,
        discountValue: p.discountValue,
        shippingAmountCents: p.shippingAmountCents,
        labourChargesCents: p.labourChargesCents,
        gstEnabled: p.gstEnabled,
        gstPercentBasisPoints: p.gstPercentBasisPoints,
        roundOffEnabled: p.roundOffEnabled,
        roundOffMode: p.roundOffMode,
      })
    : null;
  const terms = r.termsTemplate?.trim() || (quotation ? settings.termsQuotation : settings.termsInvoice);
  const back = pathname.replace(/\/print$/, "");
  const half = p ? p.gstPercentBasisPoints / 2 : 0;

  const totals: [string, number, string?][] = calc
    ? [
        ["Rent amount", calc.rentAmountCents],
        ...(calc.discountAmountCents
          ? ([[`Discount${p!.discountType === "percent" ? ` (${pct(p!.discountValue)})` : ""}`, -calc.discountAmountCents]] as [string, number][])
          : []),
        ...(p!.shippingAmountCents ? ([["Shipping", p!.shippingAmountCents]] as [string, number][]) : []),
        ...(p!.labourChargesCents ? ([["Labour charges", p!.labourChargesCents]] as [string, number][]) : []),
        ...(gstCharged
          ? ([
              ["Taxable value", calc.taxableAmountCents, "border-t border-line pt-1.5"],
              [`CGST @ ${pct(half)}`, calc.cgstAmountCents],
              [`SGST @ ${pct(half)}`, calc.sgstAmountCents],
            ] as [string, number, string?][])
          : []),
        ...(calc.roundOffAdjustmentCents ? ([["Round off", calc.roundOffAdjustmentCents]] as [string, number][]) : []),
      ]
    : [];

  return (
    <div className="min-h-screen bg-background py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between gap-2 px-3 print:hidden">
        <Link to={back} className="text-sm font-medium text-primary hover:underline">
          ← Back to {r.id}
        </Link>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
          Print / Save as PDF
        </button>
      </div>

      <article className="mx-auto max-w-3xl rounded-xl border border-line bg-surface p-4 sm:p-10 text-sm text-ink print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-primary pb-5">
          <div className="flex items-start gap-3">
            <OrgLogo name={org?.name ?? ""} logoUrl={org?.logoUrl} size={48} />
            <div className="max-w-xs text-xs leading-relaxed text-muted">
              <p className="text-lg font-bold leading-tight text-ink">{org?.name}</p>
              {r.branchName ? <p>{r.branchName}</p> : null}
              {org?.address ? <p>{org.address}</p> : null}
              {org?.phone || org?.email ? <p>{[org?.phone, org?.email].filter(Boolean).join(" · ")}</p> : null}
              {org?.gstNumber ? <p className="font-semibold text-ink">GSTIN {org.gstNumber}</p> : null}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold uppercase tracking-wide text-primary">{title}</p>
            <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-xs">
              <dt className="text-muted">{quotation ? "Quotation no." : "Invoice no."}</dt>
              <dd className="num font-semibold">{r.id}</dd>
              <dt className="text-muted">Date</dt>
              <dd className="num">{formatDDMMYYYY(r.bookingDate)}</dd>
              <dt className="text-muted">Rental period</dt>
              <dd className="num">
                {formatDateTime(r.rentFrom, r.rentFromTime)} – {formatDateTime(r.rentTo, r.rentToTime)}
              </dd>
            </dl>
          </div>
        </header>

        <section className="mt-5 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{quotation ? "Prepared for" : "Bill to"}</p>
            <p className="mt-1 font-semibold">{r.customerName}</p>
            {r.customerMobile ? <p className="text-xs text-muted">{r.customerMobile}</p> : null}
            {r.billingAddress ? <p className="whitespace-pre-line text-xs text-muted">{r.billingAddress}</p> : null}
            {customer?.gstNumber ? <p className="text-xs font-semibold">GSTIN {customer.gstNumber}</p> : null}
          </div>
          {r.shippingAddress && r.shippingAddress !== r.billingAddress ? (
            <div className="sm:text-right print:text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Deliver to</p>
              <p className="mt-1 whitespace-pre-line text-xs text-muted">{r.shippingAddress}</p>
            </div>
          ) : null}
        </section>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-y border-line bg-tablehead text-left font-semibold text-slate-600 print:bg-transparent">
                <th className="hidden px-2 py-2 sm:table-cell print:table-cell">#</th>
                <th className="px-2 py-2">Item</th>
                <th className="px-2 py-2">Period</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Rate</th>
                <th className="px-2 py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {r.lineItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-2 py-4 text-center text-muted">
                    No items yet.
                  </td>
                </tr>
              ) : null}
              {r.lineItems.map((li, i) => (
                <tr key={li.id ?? i} className="border-b border-line align-top">
                  <td className="hidden px-2 py-2 sm:table-cell print:table-cell">{i + 1}</td>
                  <td className="px-2 py-2">
                    {li.assetName}
                    {li.serialNo ? <span className="block text-muted">S/N {li.serialNo}</span> : null}
                    {li.comment ? <span className="block text-muted">{li.comment}</span> : null}
                  </td>
                  <td className="num px-2 py-2 sm:whitespace-nowrap print:whitespace-nowrap">
                    {formatDDMMYYYY(li.rentFrom)} – {formatDDMMYYYY(li.rentTo)}
                  </td>
                  <td className="num px-2 py-2 text-right">{li.qty}</td>
                  <td className="num px-2 py-2 text-right">
                    {formatCentsINR(li.assetPriceCents)}
                    {li.unit ? <span className="text-muted">/{li.unit}</span> : null}
                  </td>
                  <td className="num px-2 py-2 text-right">{formatCentsINR(li.totalPriceCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {calc ? (
          <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
            <div className="text-xs">
              {p!.depositTotalCents ? (
                <p>
                  <span className="text-muted">Refundable deposit: </span>
                  <span className="num font-semibold">{formatCentsINR(p!.depositTotalCents)}</span>
                </p>
              ) : null}
              {!quotation ? (
                <div className="mt-2 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
                  <span className="text-muted">Paid to date</span>
                  <span className="num text-right">{formatCentsINR(r.paid)}</span>
                  <span className="text-muted">Balance</span>
                  <span className="num text-right font-semibold">{formatCentsINR(r.rentBalanceOrRefund)}</span>
                </div>
              ) : null}
            </div>
            <dl className="grid w-72 grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs">
              {totals.map(([k, v, cls]) => (
                <div key={k} className={`contents`}>
                  <dt className={`text-muted ${cls ?? ""}`}>{k}</dt>
                  <dd className={`num text-right ${cls ?? ""}`}>{v < 0 ? `− ${formatCentsINR(-v)}` : formatCentsINR(v)}</dd>
                </div>
              ))}
              <dt className="border-t border-line pt-2 text-sm font-bold">{quotation ? "Estimated total" : "Grand total"}</dt>
              <dd className="num border-t border-line pt-2 text-right text-sm font-bold">{formatCentsINR(calc.grandTotalCents)}</dd>
            </dl>
          </div>
        ) : null}
        {calc ? (
          <p className="mt-3 text-xs">
            <span className="text-muted">Amount in words: </span>
            <span className="font-medium">{rupeesInWords(Math.max(0, calc.grandTotalCents))}</span>
          </p>
        ) : null}

        {terms ? (
          <section className="mt-8 border-t border-line pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Terms &amp; conditions</p>
            <p className="mt-1.5 whitespace-pre-line text-[11px] leading-relaxed text-slate-600">{terms}</p>
          </section>
        ) : null}

        <footer className="mt-14 flex items-end justify-between gap-6 text-xs text-muted">
          {quotation ? <p>We look forward to working with you.</p> : <p className="border-t border-slate-400 px-8 pt-1">Customer signature</p>}
          <p className="border-t border-slate-400 px-8 pt-1">For {org?.name}</p>
        </footer>
      </article>
    </div>
  );
}
