import { useEffect, useState } from "react";
import clsx from "clsx";
import { EMAIL_EVENTS, EMAIL_EVENT_INFO, type EmailEvent, type RentoutDTO } from "@aeoncare/shared";
import { Modal } from "../../../components/Modal.js";
import { FloatInput, FloatSelect, btn } from "../../../components/form/Float.js";
import { useEmailPreview, useOrderEmails, useSendOrderEmail } from "../../../hooks/useAlerts.js";
import { StatusBadge } from "../../Settings/NotifyRemindPage.js";

/** Email this order to the customer using one of the business's templates, edited before sending if needed. */
export function EmailOrderModal({ rentout, onClose }: { rentout: RentoutDTO; onClose: () => void }) {
  const [event, setEvent] = useState<EmailEvent>(rentout.type === "quotation" ? "quotation" : "invoice");
  const preview = useEmailPreview(rentout.id, event);
  const allHistory = useOrderEmails(rentout.id);
  const history = { data: allHistory.data?.filter((l) => !l.event.startsWith("wa:")) };
  const send = useSendOrderEmail(rentout.id);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (preview.data) {
      setTo((t) => t || preview.data.to);
      setSubject(preview.data.subject);
      setBody(preview.data.body);
    }
  }, [preview.data]);

  const choices = EMAIL_EVENTS.filter((e) => (rentout.type === "quotation" ? e === "quotation" : e !== "quotation"));

  async function submit() {
    setMsg(null);
    try {
      await send.mutateAsync({ event, to: to.trim(), subject, body });
      setMsg({ ok: true, text: `Sent to ${to.trim()}` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not send" });
    }
  }

  return (
    <Modal title={`Email ${rentout.id} to the customer`} onClose={onClose} wide>
      <div className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <FloatSelect label="Template" value={event} onChange={(e) => setEvent(e.target.value as EmailEvent)}>
            {choices.map((e) => (
              <option key={e} value={e}>
                {EMAIL_EVENT_INFO[e].label}
              </option>
            ))}
          </FloatSelect>
          <FloatInput label="To" type="email" value={to} maxLength={200} onChange={(e) => setTo(e.target.value)} placeholder="customer@example.com" />
        </div>
        {!preview.data?.to && !to ? <p className="text-xs text-[#8A5A0B]">This customer has no email saved. Type one above, or add it to the customer.</p> : null}
        <FloatInput label="Subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Message
          <textarea
            value={body}
            maxLength={5000}
            rows={11}
            onChange={(e) => setBody(e.target.value)}
            className="rounded-lg border border-line px-3 py-2 font-body text-sm text-ink focus-visible:ring-2 focus-visible:ring-primary"
          />
        </label>
        <p className="text-xs text-muted">Changes here are for this email only. To change the wording for everyone, use Settings → Email templates.</p>
        {msg ? <p className={clsx("text-sm", msg.ok ? "text-sage" : "text-coral")}>{msg.text}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btn.ghost}>
            Close
          </button>
          <button type="button" disabled={send.isPending || !to.trim() || !subject.trim() || !body.trim()} onClick={submit} className={btn.green}>
            {send.isPending ? "Sending…" : "Send email"}
          </button>
        </div>

        <section className="rounded-lg border border-line">
          <p className="border-b border-line px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">Emails for this order</p>
          {!history.data?.length ? (
            <p className="px-3 py-2 text-sm text-muted">None yet.</p>
          ) : (
            <ul className="max-h-48 divide-y divide-line overflow-y-auto text-sm">
              {history.data.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="w-32 text-xs text-muted">{new Date(l.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="min-w-0 flex-1 truncate text-ink">{l.subject}</span>
                  <span className="text-xs text-muted">{l.to}</span>
                  <StatusBadge status={l.status} detail={l.detail} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  );
}
