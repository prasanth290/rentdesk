import { useEffect, useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatCentsINR, formatDDMMYYYY, RETURN_CONDITION_LABELS, whatsappLink, whatsappNumber, type DocumentSettingsDTO, type RentoutMovementDTO, formatDateTime } from "@aeoncare/shared";
import { DOCUMENT_SETTINGS_KEY } from "../Settings/DocumentSettingsPage.js";
import { api } from "../../lib/api.js";
import { useRentout } from "../../hooks/useRentouts.js";
import { useMovements } from "../../hooks/useRentoutFlow.js";
import { useAuth } from "../../state/authStore.js";
import { OrgLogo } from "../../components/OrgLogo.js";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/**
 * Printable return receipt: what came back in one batch (?no=RC100001), or every return on the order
 * when no number is given. Opened from the Receive tab, without the app chrome.
 */
export function ReturnReceiptPage() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const no = params.get("no");
  const org = useAuth().me?.organization;
  const { data: rentout, error } = useRentout(id);
  const { data: movements } = useMovements(id);
  const { data: settings } = useQuery({ queryKey: DOCUMENT_SETTINGS_KEY, queryFn: () => api.get<DocumentSettingsDTO>("/settings/documents") });

  const returns = useMemo(() => (movements ?? []).filter((m) => m.kind === "return" && (!no || m.receiptNo === no)).sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id), [movements, no]);

  useEffect(() => {
    if (rentout) document.title = `Return receipt ${no ?? rentout.id}`;
  }, [rentout, no]);

  if (error) return <p className="p-10 text-center text-sm text-coral">This order could not be found.</p>;
  if (!rentout || !movements) return <p className="p-10 text-center text-sm text-muted">Loading receipt…</p>;
  if (!returns.length) {
    return (
      <p className="p-10 text-center text-sm text-muted">
        {no ? `No return ${no} on ${rentout.id}.` : `Nothing has been received back on ${rentout.id} yet.`}{" "}
        <Link to={`/rentouts/${rentout.id}`} className="text-primary hover:underline">
          Back to the order
        </Link>
      </p>
    );
  }

  const receivedAt = returns[returns.length - 1].at;
  const receivedBy = [...new Set(returns.map((m) => m.byName).filter(Boolean))].join(", ");
  const problems = returns.filter((m) => m.condition && m.condition !== "good");
  const units = rentout.lineItems.reduce((n, l) => n + l.qty, 0);
  const back = rentout.lineItems.reduce((n, l) => n + (l.returnedQty ?? 0), 0);
  const stillOut = rentout.lineItems.filter((l) => (l.deliveredQty ?? 0) - (l.returnedQty ?? 0) > 0);
  const photos = returns.flatMap((m) => m.photoUrls);

  const summary = [
    `Hello ${rentout.customerName}, we've received these items for ${rentout.id}${no ? ` (receipt ${no})` : ""}:`,
    ...returns.map((m) => `• ${m.assetName} × ${m.qty}${m.condition && m.condition !== "good" ? ` (${RETURN_CONDITION_LABELS[m.condition]})` : ""}`),
    stillOut.length ? `Still with you: ${stillOut.map((l) => `${l.assetName ?? "item"} × ${(l.deliveredQty ?? 0) - (l.returnedQty ?? 0)}`).join(", ")}` : "Everything is back. Thank you!",
    `– ${org?.name ?? ""}`,
  ].join("\n");

  return (
    <div className="min-h-screen bg-background py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center gap-2 px-3 print:hidden">
        <Link to={`/rentouts/${rentout.id}`} className="mr-auto text-sm font-medium text-primary hover:underline">
          ← Back to {rentout.id}
        </Link>
        <a
          href={whatsappLink(whatsappNumber(rentout.customerMobile), summary)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border border-[#25D366]/50 bg-surface px-4 py-2 text-sm font-semibold text-[#128C4B] hover:bg-[#25D366]/10"
        >
          WhatsApp
        </a>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
          Print / Save as PDF
        </button>
      </div>

      <article className="mx-auto max-w-3xl rounded-xl border border-line bg-surface p-4 text-sm text-ink sm:p-10 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-primary pb-5">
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
            <p className="text-xl font-bold uppercase tracking-wide text-primary">Return receipt</p>
            <p className="num mt-1 text-xs text-muted">{no ? `No. ${no}` : "All returns"}</p>
            <p className="num text-xs text-muted">
              {formatDDMMYYYY(receivedAt)}, {time(receivedAt)}
            </p>
          </div>
        </header>

        <dl className="mt-5 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {(
            [
              ["Customer", rentout.customerName + (rentout.customerMobile ? ` · ${rentout.customerMobile}` : "")],
              ["Order", rentout.id],
              ["Rental period", `${formatDateTime(rentout.rentFrom, rentout.rentFromTime)} – ${formatDateTime(rentout.rentTo, rentout.rentToTime)}`],
              ["Received by", receivedBy || "—"],
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-line pb-1.5">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[480px] text-xs">
            <thead>
              <tr className="border-b-2 border-ink/70 text-left font-semibold uppercase tracking-wide text-slate-600">
                <th className="py-2 pr-2">Item</th>
                <th className="py-2 pr-2">Serial no.</th>
                <th className="py-2 pr-2 text-right">Qty</th>
                <th className="py-2 pr-2">Condition</th>
                <th className="py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {returns.map((m: RentoutMovementDTO) => (
                <tr key={m.id} className="border-b border-line align-top">
                  <td className="py-2 pr-2 font-medium">
                    {m.assetName}
                    {!no && m.receiptNo ? <span className="block text-[10px] font-normal text-muted">{m.receiptNo}</span> : null}
                  </td>
                  <td className="py-2 pr-2 text-muted">{m.serials.join(", ") || "—"}</td>
                  <td className="num py-2 pr-2 text-right">{m.qty}</td>
                  <td className={`py-2 pr-2 font-semibold ${m.condition && m.condition !== "good" ? "text-coral" : "text-sage"}`}>{m.condition ? RETURN_CONDITION_LABELS[m.condition] : "Good"}</td>
                  <td className="py-2 text-muted">{m.note || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Order status today</p>
            <p className="mt-1 font-semibold">
              {back} of {units} unit{units === 1 ? "" : "s"} back
            </p>
            {stillOut.length ? (
              <ul className="mt-1 text-xs text-coral">
                {stillOut.map((l) => (
                  <li key={l.id}>
                    Still out: {l.assetName} × {(l.deliveredQty ?? 0) - (l.returnedQty ?? 0)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-sage">Everything is back.</p>
            )}
          </div>
          <div className="rounded-lg border border-line p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Money</p>
            <dl className="mt-1 space-y-0.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted">Deposit held</dt>
                <dd className="num font-semibold">{formatCentsINR(rentout.deposited)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Rent balance</dt>
                <dd className="num font-semibold">{formatCentsINR(Math.max(0, rentout.rentBalanceOrRefund))}</dd>
              </div>
            </dl>
          </div>
        </div>

        {problems.length ? (
          <p className="mt-4 rounded-lg bg-coral/10 px-4 py-3 text-xs text-coral">
            {problems.reduce((n, m) => n + m.qty, 0)} unit(s) came back damaged or missing. Repair or replacement may be charged or adjusted against the deposit, as per the terms.
          </p>
        ) : null}

        {photos.length ? (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Photos at return</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {photos.map((u) => (
                <img key={u} src={u} alt="Return photo" className="h-20 w-20 rounded object-cover ring-1 ring-line" />
              ))}
            </div>
          </div>
        ) : null}

        {settings?.termsReceipt ? <p className="mt-6 whitespace-pre-line text-xs leading-relaxed text-slate-600">{settings.termsReceipt}</p> : null}

        <footer className="mt-14 flex items-end justify-between gap-6 text-xs text-muted">
          <p className="border-t border-slate-400 px-6 pt-1">Customer signature</p>
          <p className="border-t border-slate-400 px-6 pt-1">Received by</p>
        </footer>
      </article>
    </div>
  );
}
