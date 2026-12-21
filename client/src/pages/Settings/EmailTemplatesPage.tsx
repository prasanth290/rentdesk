import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { EMAIL_EVENTS, EMAIL_EVENT_INFO, EMAIL_PLACEHOLDERS, SAMPLE_VALUES, fillTemplate, type EmailEvent } from "@aeoncare/shared";
import { FloatInput, btn } from "../../components/form/Float.js";
import { useAuth } from "../../state/authStore.js";
import { useEmailTemplates, useResetTemplate, useResetWhatsappTemplate, useSaveTemplate, useSaveWhatsappTemplate, useTestTemplate, useWhatsappTemplates } from "../../hooks/useAlerts.js";
import { WhatsappBubble } from "../Rentouts/detail/WhatsappOrderModal.js";

const TRIGGER_TEXT = { auto: "Sent automatically", scheduled: "Sent every morning when due", manual: "Sent from the order's Email button" };

/** Settings → Message templates: the wording of each customer email and WhatsApp message, with {{placeholders}} and a live preview. */
export function EmailTemplatesPage() {
  const { can } = useAuth();
  const editable = can("settings.manage");
  const [params, setParams] = useSearchParams();
  const wa = params.get("channel") === "whatsapp";
  const emailT = useEmailTemplates();
  const waT = useWhatsappTemplates();
  const templates = wa ? waT.data : emailT.data;
  const saveEmail = useSaveTemplate();
  const saveWa = useSaveWhatsappTemplate();
  const resetEmail = useResetTemplate();
  const resetWa = useResetWhatsappTemplate();
  const save = wa ? saveWa : saveEmail;
  const reset = wa ? resetWa : resetEmail;
  const test = useTestTemplate();
  const [event, setEvent] = useState<EmailEvent>("booking_confirmed");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const current = templates?.find((t) => t.event === event);
  useEffect(() => {
    if (current) {
      setSubject(current.subject);
      setBody(current.body);
      setMsg(null);
    }
  }, [wa, current?.event, current?.subject, current?.body]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = !!current && (subject !== current.subject || body !== current.body);

  function insert(key: string) {
    const token = `{{${key}}}`;
    const el = bodyRef.current;
    if (!el) return setBody((b) => b + token);
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function run(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Something went wrong" });
    }
  }

  function pick(next: EmailEvent) {
    if (dirty && !window.confirm("Leave without saving your changes to this message?")) return;
    setEvent(next);
  }

  function switchChannel(toWa: boolean) {
    if (toWa === wa) return;
    if (dirty && !window.confirm("Leave without saving your changes to this message?")) return;
    setParams(toWa ? { channel: "whatsapp" } : {}, { replace: true });
  }

  return (
    <div className="mx-3 mt-3 flex flex-col gap-3 pb-8">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">
          <Link to="/settings" className="font-semibold text-primary hover:underline">
            Settings
          </Link>{" "}
          › Message templates
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="mt-0.5 text-lg font-bold text-ink">Message templates</h1>
          <div className="ml-auto flex rounded-lg border border-line p-0.5 text-sm" role="tablist" aria-label="Channel">
            {[
              { v: false, label: "Email" },
              { v: true, label: "WhatsApp" },
            ].map((c) => (
              <button
                key={c.label}
                type="button"
                role="tab"
                aria-selected={wa === c.v}
                onClick={() => switchChannel(c.v)}
                className={clsx("rounded-md px-4 py-1.5 font-medium", wa === c.v ? "bg-primary text-white" : "text-ink hover:bg-background")}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted">
          The words your customers read, by email or WhatsApp. Choose which emails go out by themselves in{" "}
          <Link to="/settings/notifications" className="text-primary hover:underline">
            Notify &amp; remind
          </Link>
          .
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-[240px_1fr]">
        <nav className="flex flex-col rounded-xl border border-line bg-surface p-2" aria-label="Emails">
          {EMAIL_EVENTS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => pick(e)}
              className={clsx("flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm", e === event ? "bg-primary text-white" : "text-ink hover:bg-background")}
            >
              {EMAIL_EVENT_INFO[e].label}
              {templates?.find((t) => t.event === e)?.customised ? <span className={clsx("text-[10px] font-semibold", e === event ? "text-white/80" : "text-primary")}>EDITED</span> : null}
            </button>
          ))}
        </nav>

        {current ? (
          <div className="grid gap-3 xl:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
              <div>
                <h2 className="text-sm font-bold text-ink">{EMAIL_EVENT_INFO[event].label}</h2>
                <p className="text-xs text-muted">
                  {wa
                    ? "Opened from the order's WhatsApp button, ready to send from your own WhatsApp. Use *stars* for bold."
                    : `${EMAIL_EVENT_INFO[event].about} ${TRIGGER_TEXT[EMAIL_EVENT_INFO[event].trigger]}.`}
                </p>
              </div>
              {wa ? null : <FloatInput label="Subject" value={subject} maxLength={200} disabled={!editable} onChange={(e) => setSubject(e.target.value)} />}
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Message
                <textarea
                  ref={bodyRef}
                  value={body}
                  maxLength={wa ? 3000 : 5000}
                  rows={14}
                  disabled={!editable}
                  onChange={(e) => setBody(e.target.value)}
                  className="rounded-lg border border-line px-3 py-2 font-body text-sm text-ink focus-visible:ring-2 focus-visible:ring-primary"
                />
              </label>
              {editable ? (
                <div>
                  <p className="mb-1.5 text-xs text-muted">Click to insert at the cursor:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {EMAIL_PLACEHOLDERS.map((p) => (
                      <button key={p.key} type="button" title={`{{${p.key}}}`} onClick={() => insert(p.key)} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-white">
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {msg ? <p className={clsx("text-sm", msg.ok ? "text-sage" : "text-coral")}>{msg.text}</p> : null}
              {editable ? (
                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  {current.customised ? (
                    <button type="button" disabled={reset.isPending} onClick={() => void run(() => reset.mutateAsync(event), "Back to the default wording")} className={btn.ghost}>
                      Reset to default
                    </button>
                  ) : null}
                  {wa ? null : (
                  <button
                    type="button"
                    disabled={test.isPending || !subject.trim() || !body.trim()}
                    onClick={() => void run(() => test.mutateAsync({ event, subject, body }), "Test email sent to you")}
                    className={btn.outline}
                  >
                    {test.isPending ? "Sending…" : "Send me a test"}
                  </button>
                  )}
                  <button
                    type="button"
                    disabled={!dirty || save.isPending || (!wa && !subject.trim()) || !body.trim()}
                    onClick={() => void run(() => (wa ? saveWa.mutateAsync({ event, body }) : saveEmail.mutateAsync({ event, subject, body })), "Saved")}
                    className={clsx(btn.green, "ml-auto")}
                  >
                    {save.isPending ? "Saving…" : "Save"}
                  </button>
                </div>
              ) : null}
            </section>

            <section className="flex flex-col rounded-xl border border-line bg-surface">
              <p className="border-b border-line px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted">Preview with sample details</p>
              <div className="px-5 py-4">
                {wa ? (
                  <WhatsappBubble text={fillTemplate(body, SAMPLE_VALUES)} />
                ) : (
                  <>
                    <p className="text-xs text-muted">Subject</p>
                    <p className="font-semibold text-ink">{fillTemplate(subject, SAMPLE_VALUES)}</p>
                    <div className="mt-4 whitespace-pre-wrap rounded-lg bg-background p-4 text-sm leading-relaxed text-ink">{fillTemplate(body, SAMPLE_VALUES)}</div>
                  </>
                )}
                {/\{\{\s*[a-z_]+\s*\}\}/.test(fillTemplate(subject + body, SAMPLE_VALUES)) ? (
                  <p className="mt-2 text-xs text-coral">Some {"{{…}}"} names aren't recognised — check the spelling, or use the buttons to insert them.</p>
                ) : null}
              </div>
            </section>
          </div>
        ) : (
          <p className="p-6 text-sm text-muted">Loading…</p>
        )}
      </div>
    </div>
  );
}
