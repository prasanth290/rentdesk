import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { EMAIL_EVENT_INFO, type AlertSettings } from "@aeoncare/shared";
import { FloatInput, btn } from "../../components/form/Float.js";
import { useAuth } from "../../state/authStore.js";
import { useAlertSettings, useEmailLog, useSaveAlertSettings } from "../../hooks/useAlerts.js";

type EmailKey = keyof AlertSettings["email"];

function Toggle({ on, onChange, disabled, label, hint, children }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-3 border-b border-line py-3 last:border-0">
      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span>
          <span className="font-medium text-ink">{label}</span>
          {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
        </span>
      </label>
      {children}
    </div>
  );
}

function Days({ value, onChange, disabled, min, max, before, after }: { value: number; onChange: (n: number) => void; disabled?: boolean; min: number; max: number; before: string; after: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      {before}
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Math.floor(Number(e.target.value) || min))))}
        className="num w-16 rounded-lg border border-line px-2 py-1 text-sm text-ink disabled:bg-slate-50"
      />
      {after}
    </label>
  );
}

const AUTO: EmailKey[] = ["booking_confirmed", "delivered", "returned", "payment_received"];

/** Settings → Notify & remind: in-app alerts, automatic customer emails, the morning summary and the sender details. */
export function NotifyRemindPage() {
  const { can } = useAuth();
  const editable = can("settings.manage");
  const q = useAlertSettings();
  const save = useSaveAlertSettings();
  const log = useEmailLog();
  const [form, setForm] = useState<AlertSettings | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (q.data && !form) setForm(q.data.settings);
  }, [q.data, form]);

  const set = (p: Partial<AlertSettings>) => setForm((f) => f && { ...f, ...p });
  const setEmail = (k: EmailKey, v: boolean) => setForm((f) => f && { ...f, email: { ...f.email, [k]: v } });
  const setInApp = (k: keyof AlertSettings["inApp"], v: boolean) => setForm((f) => f && { ...f, inApp: { ...f.inApp, [k]: v } });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setMsg(null);
    try {
      const saved = await save.mutateAsync(form);
      setForm(saved.settings);
      setMsg({ ok: true, text: "Saved" });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    }
  }

  const info = q.data;
  const replyTo = form?.replyTo || info?.businessEmail;

  return (
    <div className="mx-3 mt-3 flex max-w-4xl flex-col gap-3 pb-8">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">
          <Link to="/settings" className="font-semibold text-primary hover:underline">
            Settings
          </Link>{" "}
          › Notify &amp; remind
        </p>
        <h1 className="mt-0.5 text-lg font-bold text-ink">Notify &amp; remind</h1>
        <p className="text-sm text-muted">What the bell tells your team, and which emails your customers get by themselves.</p>
      </div>

      {info && !info.emailReady ? (
        <p className="rounded-xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm text-[#8A5A0B]">
          Email sending isn't switched on for this server yet, so customer emails are saved as "not sent". You can set everything up now; it starts working once
          email is configured.
        </p>
      ) : null}

      {!form ? <p className="p-6 text-sm text-muted">Loading…</p> : null}
      {form ? (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Alerts for your team</h2>
            <p className="text-xs text-muted">Shown under the bell, checked every morning.</p>
            <Toggle on={form.inApp.rentStarting} disabled={!editable} onChange={(v) => setInApp("rentStarting", v)} label="Rent starting today" hint="Orders whose rent begins today." />
            <Toggle on={form.inApp.returnDue} disabled={!editable} onChange={(v) => setInApp("returnDue", v)} label="Return due today" hint="Items that should come back today." />
            <Toggle
              on={form.inApp.overdue}
              disabled={!editable}
              onChange={(v) => setInApp("overdue", v)}
              label="Overdue"
              hint="Items still out after the return date. Such orders are also marked Overdue."
            />
            <Toggle on={form.inApp.paymentDue} disabled={!editable} onChange={(v) => setInApp("paymentDue", v)} label="Payment due" hint="Rent has ended and a balance is unpaid (daily)." />
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center">
              <div>
                <h2 className="text-sm font-bold text-ink">Emails to customers</h2>
                <p className="text-xs text-muted">Only customers with an email address get them. Each one goes once.</p>
              </div>
              <Link to="/settings/email-templates" className="ml-auto text-sm font-medium text-primary hover:underline">
                Edit the wording →
              </Link>
            </div>
            {AUTO.map((k) => (
              <Toggle key={k} on={form.email[k]} disabled={!editable} onChange={(v) => setEmail(k, v)} label={EMAIL_EVENT_INFO[k].label} hint={EMAIL_EVENT_INFO[k].about} />
            ))}
            <Toggle on={form.email.return_reminder} disabled={!editable} onChange={(v) => setEmail("return_reminder", v)} label="Return reminder" hint="While items are still out.">
              <Days value={form.returnReminderDays} min={0} max={14} disabled={!editable || !form.email.return_reminder} onChange={(n) => set({ returnReminderDays: n })} before="Send" after="day(s) before the return date" />
            </Toggle>
            <Toggle on={form.email.overdue_reminder} disabled={!editable} onChange={(v) => setEmail("overdue_reminder", v)} label="Overdue reminder" hint="After the return date, until everything is back.">
              <Days value={form.overdueEveryDays} min={1} max={30} disabled={!editable || !form.email.overdue_reminder} onChange={(n) => set({ overdueEveryDays: n })} before="Every" after="day(s)" />
            </Toggle>
            <Toggle on={form.email.payment_reminder} disabled={!editable} onChange={(v) => setEmail("payment_reminder", v)} label="Payment reminder" hint="After the rent ends while a balance is unpaid.">
              <Days value={form.paymentEveryDays} min={1} max={30} disabled={!editable || !form.email.payment_reminder} onChange={(n) => set({ paymentEveryDays: n })} before="Every" after="day(s)" />
            </Toggle>
            <p className="mt-2 text-xs text-muted">Quotations and invoices are emailed by hand from the order's Email button.</p>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Morning summary</h2>
            <Toggle
              on={form.dailySummary}
              disabled={!editable}
              onChange={(v) => set({ dailySummary: v })}
              label="Email me a summary every morning"
              hint={`Today's deliveries, returns and overdue orders, sent to ${replyTo || "your business email (add one in Business profile)"}.`}
            />
          </section>

          <section id="email" className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Sender details</h2>
            <p className="text-xs text-muted">Emails go out from RentDesk's mail server under your business name. When a customer replies, it comes to you.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <FloatInput
                label="Sender name"
                value={form.senderName ?? ""}
                maxLength={80}
                placeholder={info?.businessName}
                disabled={!editable}
                onChange={(e) => set({ senderName: e.target.value || null })}
                hint={<span className="text-muted">Empty = {info?.businessName}</span>}
              />
              <FloatInput
                label="Replies go to"
                type="email"
                value={form.replyTo ?? ""}
                maxLength={200}
                placeholder={info?.businessEmail ?? "you@example.com"}
                disabled={!editable}
                onChange={(e) => set({ replyTo: e.target.value || null })}
                hint={<span className="text-muted">Empty = your business email{info?.businessEmail ? ` (${info.businessEmail})` : ""}</span>}
              />
            </div>
          </section>

          {editable ? (
            <div className="sticky bottom-0 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
              {msg ? <span className={clsx("text-sm", msg.ok ? "text-sage" : "text-coral")}>{msg.text}</span> : null}
              <button type="submit" disabled={save.isPending} className={clsx(btn.green, "ml-auto")}>
                {save.isPending ? "Saving…" : "Save"}
              </button>
            </div>
          ) : (
            <p className="text-sm text-muted">Only owners and admins can change these.</p>
          )}
        </form>
      ) : null}

      <section className="rounded-xl border border-line bg-surface">
        <h2 className="border-b border-line px-5 py-3 text-sm font-bold text-ink">Recent emails and WhatsApp messages</h2>
        {!log.data?.length ? (
          <p className="px-5 py-4 text-sm text-muted">Nothing sent yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {log.data.slice(0, 30).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5">
                <span className="w-36 text-xs text-muted">{new Date(l.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium text-ink">{l.subject}</span>
                  <span className="ml-2 text-xs text-muted">to {l.to}</span>
                </span>
                {l.rentoutId ? (
                  <Link to={`/rentouts/${l.rentoutId}`} className="text-xs text-primary hover:underline">
                    {l.rentoutId}
                  </Link>
                ) : null}
                <StatusBadge status={l.status} detail={l.detail} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function StatusBadge({ status, detail }: { status: "sent" | "failed" | "skipped" | "opened"; detail: string | null }) {
  if (status === "opened")
    return (
      <span title={detail ?? undefined} className="rounded-full bg-[#25D366]/15 px-2 py-0.5 text-xs font-medium text-[#128C4B]">
        WhatsApp
      </span>
    );
  return (
    <span
      title={detail ?? undefined}
      className={clsx(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        status === "sent" ? "bg-sage/15 text-sage" : status === "failed" ? "bg-coral/10 text-coral" : "bg-slate-100 text-slate-600",
      )}
    >
      {status === "sent" ? "Sent" : status === "failed" ? "Failed" : "Not sent"}
    </span>
  );
}
