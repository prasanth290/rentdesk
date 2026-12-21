import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GST_STATES, type InvoiceSellerDTO, type SubscriptionInvoiceSummaryDTO } from "@aeoncare/shared";
import { FloatInput, FloatSelect, btn } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";

const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Today and the first day of this month, as YYYY-MM-DD in India time. */
function monthRange() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return { from: `${today.slice(0, 8)}01`, to: today };
}

/** Who RentDesk's invoices come from. Changes apply to new invoices only. */
export function InvoiceSettingsCard() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["platform", "invoice-settings"], queryFn: () => api.get<InvoiceSellerDTO>("/platform/invoice-settings") });
  const [form, setForm] = useState<InvoiceSellerDTO | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (q.data && !form) setForm(q.data);
  }, [q.data, form]);
  if (!form) return null;
  const set = (k: keyof InvoiceSellerDTO) => (e: { target: { value: string } }) => setForm({ ...form, [k]: k === "gstin" ? e.target.value.toUpperCase() : e.target.value });

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const saved = await api.put<InvoiceSellerDTO>("/platform/invoice-settings", form);
      setForm(saved);
      void qc.invalidateQueries({ queryKey: ["platform", "invoice-settings"] });
      setMsg({ ok: true, text: "Saved. New invoices will use these details." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    }
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-sm font-bold text-ink">Invoice details</h2>
      <p className="mt-0.5 text-xs text-muted">
        Printed as the seller on every subscription invoice. Leave GSTIN empty if you aren't registered under GST: invoices then show no GST split. Issued invoices never change.
      </p>
      <form onSubmit={save} className="mt-4 grid gap-5 sm:grid-cols-2">
        <FloatInput label="Legal business name" required value={form.legalName} onChange={set("legalName")} />
        <FloatInput label="Email on invoices" type="email" required value={form.email} onChange={set("email")} />
        <FloatInput label="Registered address" className="sm:col-span-2" required value={form.address} onChange={set("address")} />
        <FloatInput label="GSTIN (leave empty if not registered)" maxLength={15} value={form.gstin} onChange={set("gstin")} />
        <FloatSelect label="State" value={form.stateCode} onChange={set("stateCode")}>
          {GST_STATES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </FloatSelect>
        <FloatInput label="SAC code" inputMode="numeric" value={form.sac} onChange={set("sac")} hint="997331 = software licensing; confirm with your accountant" />
        <FloatInput label="Invoice number prefix" maxLength={5} value={form.prefix} onChange={set("prefix")} hint={`Numbers look like ${form.prefix || "RD"}/26-27/0001`} />
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" className={btn.primary}>
            Save
          </button>
          {msg ? <span className={msg.ok ? "text-sm text-[#1F8A3A]" : "text-sm text-coral"}>{msg.text}</span> : null}
        </div>
      </form>
    </section>
  );
}

/** Every invoice RentDesk has issued, with a CSV download for GST returns. */
export function InvoiceRegisterCard() {
  const [range, setRange] = useState(monthRange);
  const qs = `from=${range.from}&to=${range.to}`;
  const list = useQuery({ queryKey: ["platform", "invoices", qs], queryFn: () => api.get<SubscriptionInvoiceSummaryDTO[]>(`/platform/invoices?${qs}`) });
  const rows = list.data ?? [];
  const sum = (k: "taxablePaise" | "cgstPaise" | "sgstPaise" | "igstPaise" | "totalPaise") => rows.reduce((t, r) => t + r[k], 0);

  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h2 className="text-sm font-bold text-ink">Subscription invoices</h2>
          <p className="mt-0.5 text-xs text-muted">Issued automatically when a payment succeeds. Download the CSV for your GST returns.</p>
        </div>
        <label className="text-xs text-muted">
          From
          <input type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })} className="ml-1 rounded-md border border-line px-2 py-1 text-sm text-ink" />
        </label>
        <label className="text-xs text-muted">
          To
          <input type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })} className="ml-1 rounded-md border border-line px-2 py-1 text-sm text-ink" />
        </label>
        <a href={`/api/platform/invoices.csv?${qs}`} className={btn.outline}>
          Download CSV
        </a>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-600">
              {["Invoice no.", "Date", "Business", "GSTIN", "Place of supply", "Taxable", "CGST", "SGST", "IGST", "Total", ""].map((h, i) => (
                <th key={h || i} className={`border-b border-line bg-tablehead px-3 py-2.5 ${i >= 5 && i <= 9 ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.isLoading ? (
              <tr>
                <td colSpan={11} className="px-3 py-6 text-center text-muted">
                  Loading…
                </td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td colSpan={11} className="px-3 py-6 text-center text-muted">
                  No invoices in this period.
                </td>
              </tr>
            ) : null}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <td className="num whitespace-nowrap px-3 py-2 font-medium">{r.number}</td>
                <td className="whitespace-nowrap px-3 py-2">{shortDate(r.issuedAt)}</td>
                <td className="px-3 py-2">{r.buyerName}</td>
                <td className="num px-3 py-2 text-muted">{r.buyerGstin ?? "—"}</td>
                <td className="px-3 py-2 text-muted">{r.placeOfSupply}</td>
                <td className="num px-3 py-2 text-right">{money(r.taxablePaise)}</td>
                <td className="num px-3 py-2 text-right">{money(r.cgstPaise)}</td>
                <td className="num px-3 py-2 text-right">{money(r.sgstPaise)}</td>
                <td className="num px-3 py-2 text-right">{money(r.igstPaise)}</td>
                <td className="num px-3 py-2 text-right font-semibold">{money(r.totalPaise)}</td>
                <td className="px-3 py-2 text-right">
                  <Link to={`/platform/invoices/${r.id}`} className="text-xs font-semibold text-primary hover:underline">
                    View
                  </Link>
                </td>
              </tr>
            ))}
            {rows.length ? (
              <tr className="font-semibold">
                <td colSpan={5} className="px-3 py-2 text-right text-xs text-muted">
                  {rows.length} invoice{rows.length === 1 ? "" : "s"}
                </td>
                <td className="num px-3 py-2 text-right">{money(sum("taxablePaise"))}</td>
                <td className="num px-3 py-2 text-right">{money(sum("cgstPaise"))}</td>
                <td className="num px-3 py-2 text-right">{money(sum("sgstPaise"))}</td>
                <td className="num px-3 py-2 text-right">{money(sum("igstPaise"))}</td>
                <td className="num px-3 py-2 text-right">{money(sum("totalPaise"))}</td>
                <td />
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
