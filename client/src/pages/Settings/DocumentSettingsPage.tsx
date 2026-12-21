import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GST_RATE_CHOICES, type DocumentSettingsDTO } from "@aeoncare/shared";
import { FloatSelect, FloatTextarea, btn } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";
import { useAuth } from "../../state/authStore.js";

export const DOCUMENT_SETTINGS_KEY = ["settings", "documents"];

/** Starting text offered when a box is empty, so nobody has to write terms from scratch. */
const SAMPLE = {
  termsQuotation:
    "1. This quotation is valid for 7 days from the date above.\n2. Prices are per the rental period shown; extra days are charged at the same rate.\n3. A refundable security deposit is collected before delivery.",
  termsInvoice:
    "1. Equipment remains our property and must be returned in the same condition.\n2. Damage or loss is charged at repair or replacement cost and may be adjusted against the deposit.\n3. Late returns are charged per extra day.\n4. The deposit is refunded after the equipment is returned and checked.",
  termsReceipt: "Thank you for your payment. Please keep this receipt for your records.",
};

const TERMS: {
  key: "termsQuotation" | "termsInvoice" | "termsReceipt";
  label: string;
  hint: string;
}[] = [
  {
    key: "termsQuotation",
    label: "Quotation terms",
    hint: "Printed at the bottom of every quotation.",
  },
  {
    key: "termsInvoice",
    label: "Rentout invoice terms",
    hint: "Printed on rentout invoices. A rentout's own terms (in its details) replace these.",
  },
  {
    key: "termsReceipt",
    label: "Payment receipt note",
    hint: "A short note printed on payment receipts.",
  },
];

/** Settings → Tax & terms: GST defaults for new rentouts/quotations and the terms printed on documents. */
export function DocumentSettingsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const editable = can("settings.manage");
  const q = useQuery({
    queryKey: DOCUMENT_SETTINGS_KEY,
    queryFn: () => api.get<DocumentSettingsDTO>("/settings/documents"),
  });
  const [form, setForm] = useState<DocumentSettingsDTO | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (q.data && !form) setForm(q.data);
  }, [q.data, form]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setMsg(null);
    setSaving(true);
    try {
      const saved = await api.put<DocumentSettingsDTO>("/settings/documents", form);
      setForm(saved);
      qc.setQueryData(DOCUMENT_SETTINGS_KEY, saved);
      void qc.invalidateQueries({ queryKey: ["onboarding"] });
      setMsg({ ok: true, text: "Saved" });
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Could not save",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-3 mt-3 flex max-w-4xl flex-col gap-3 pb-8">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">
          <Link to="/settings" className="font-semibold text-primary hover:underline">
            Settings
          </Link>{" "}
          › Tax &amp; terms
        </p>
        <h1 className="mt-0.5 text-lg font-bold text-ink">Tax &amp; terms</h1>
      </div>

      {q.isLoading || !form ? <p className="p-6 text-sm text-muted">Loading…</p> : null}
      {form ? (
        <form onSubmit={save} className="flex flex-col gap-3">
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">GST on new rentouts and quotations</h2>
            <p className="mt-0.5 text-xs text-muted">
              The starting point for each new rentout or quotation. You can still change GST on any single order in its pricing panel. Existing orders don't
              change.
            </p>
            <label className="mt-4 flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-primary"
                checked={form.taxEnabledDefault}
                disabled={!editable}
                onChange={(e) => setForm({ ...form, taxEnabledDefault: e.target.checked })}
              />
              <span>
                <span className="font-medium text-ink">Charge GST by default</span>
                <span className="block text-xs text-muted">
                  Turn this off if your business isn't registered under GST: unregistered businesses can't charge GST.
                </span>
              </span>
            </label>
            <div className="mt-4 max-w-xs">
              <FloatSelect
                label="Default GST rate"
                value={String(form.taxRateBpDefault / 100)}
                disabled={!editable || !form.taxEnabledDefault}
                onChange={(e) =>
                  setForm({
                    ...form,
                    taxRateBpDefault: Number(e.target.value) * 100,
                  })
                }
              >
                {GST_RATE_CHOICES.map((r) => (
                  <option key={r} value={r}>
                    {r}%{r === 18 ? " (most equipment rentals)" : ""}
                  </option>
                ))}
              </FloatSelect>
            </div>
            <p className="mt-2 text-xs text-muted">GST is added on top of the rent, shipping and labour, and split equally into CGST and SGST.</p>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Terms &amp; conditions</h2>
            <p className="mt-0.5 text-xs text-muted">Printed on your documents. Leave a box empty to print nothing.</p>
            <div className="mt-4 flex flex-col gap-5">
              {TERMS.map((t) => (
                <div key={t.key}>
                  <FloatTextarea
                    label={t.label}
                    rows={t.key === "termsReceipt" ? 2 : 5}
                    maxLength={5000}
                    value={form[t.key] ?? ""}
                    disabled={!editable}
                    onChange={(e) => {
                      const v = e.target.value;
                      setForm((f) => f && { ...f, [t.key]: v });
                    }}
                  />
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span>{t.hint}</span>
                    {editable && !form[t.key] ? (
                      <button
                        type="button"
                        onClick={() => setForm((f) => f && { ...f, [t.key]: SAMPLE[t.key] })}
                        className="font-semibold text-primary hover:underline"
                      >
                        Use sample text
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {editable ? (
            <div className="flex items-center gap-3">
              <button type="submit" disabled={saving} className={btn.primary}>
                {saving ? "Saving…" : "Save"}
              </button>
              {msg ? <span className={msg.ok ? "text-sm text-[#1F8A3A]" : "text-sm text-coral"}>{msg.text}</span> : null}
            </div>
          ) : (
            <p className="text-xs text-muted">Only owners and admins can change these.</p>
          )}
        </form>
      ) : null}
    </div>
  );
}
