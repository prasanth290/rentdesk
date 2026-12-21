import { Fragment, useEffect, useState } from "react";
import clsx from "clsx";
import { EMAIL_EVENTS, EMAIL_EVENT_INFO, whatsappLink, whatsappNumber, type EmailEvent, type RentoutDTO } from "@aeoncare/shared";
import { Modal } from "../../../components/Modal.js";
import { FloatInput, FloatSelect, btn } from "../../../components/form/Float.js";
import { useLogWhatsapp, useOrderEmails, useWhatsappPreview } from "../../../hooks/useAlerts.js";

/** WhatsApp-style preview: *text* shows bold, line breaks kept. */
export function WhatsappBubble({ text }: { text: string }) {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return (
    <div className="rounded-xl bg-[#ECE5DD] p-4">
      <div className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-lg rounded-tr-none bg-[#DCF8C6] px-3 py-2 text-sm leading-relaxed text-[#111B21] shadow-sm">
        {parts.map((p, i) => (p.length > 2 && p.startsWith("*") && p.endsWith("*") ? <strong key={i}>{p.slice(1, -1)}</strong> : <Fragment key={i}>{p}</Fragment>))}
      </div>
    </div>
  );
}

/** Suggest the message that fits where the order is. */
function suggested(r: RentoutDTO): EmailEvent {
  if (r.type === "quotation") return "quotation";
  if (r.status === "Overdue") return "overdue_reminder";
  if (["Delivered", "Ongoing", "Partially delivered"].includes(r.status)) return "return_reminder";
  if (r.status === "Completed") return "invoice";
  return "booking_confirmed";
}

/** Opens WhatsApp (app or web) with a filled-in message to the customer; the person presses send in WhatsApp. */
export function WhatsappOrderModal({ rentout, onClose }: { rentout: RentoutDTO; onClose: () => void }) {
  const [event, setEvent] = useState<EmailEvent>(suggested(rentout));
  const preview = useWhatsappPreview(rentout.id, event);
  const history = useOrderEmails(rentout.id);
  const log = useLogWhatsapp(rentout.id);
  const [phone, setPhone] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (preview.data) {
      setPhone((p) => (p === null ? preview.data.phone : p));
      setText(preview.data.text);
    }
  }, [preview.data]);

  const choices = EMAIL_EVENTS.filter((e) => (rentout.type === "quotation" ? e === "quotation" : e !== "quotation"));
  const number = whatsappNumber(phone);
  const badNumber = !!phone?.trim() && !number;
  const waLog = (history.data ?? []).filter((l) => l.event.startsWith("wa:"));

  async function open() {
    setMsg(null);
    // Open first (browsers block pop-ups that wait on a request), then note it in the order's history.
    window.open(whatsappLink(number, text), "_blank", "noopener");
    try {
      await log.mutateAsync({ event, phone: phone?.trim() ?? "", text });
      setMsg({ ok: true, text: "WhatsApp opened. Press send there." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not note this message" });
    }
  }

  return (
    <Modal title={`WhatsApp ${rentout.customerName || "the customer"}`} onClose={onClose} wide>
      <div className="grid gap-4 pt-1 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <FloatSelect label="Message" value={event} onChange={(e) => setEvent(e.target.value as EmailEvent)}>
            {choices.map((e) => (
              <option key={e} value={e}>
                {EMAIL_EVENT_INFO[e].label}
              </option>
            ))}
          </FloatSelect>
          <div>
            <FloatInput label="Mobile" type="tel" list="wa-phones" maxLength={30} value={phone ?? ""} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" />
            <datalist id="wa-phones">
              {preview.data?.phones.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <p className={clsx("mt-1 text-xs", badNumber ? "text-coral" : "text-muted")}>
              {badNumber
                ? "This doesn't look like a mobile number. Ten digits are taken as an Indian number."
                : number
                  ? `Opens a chat with +${number}.`
                  : "No number: you'll pick the chat inside WhatsApp."}
            </p>
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Text
            <textarea
              value={text}
              maxLength={3000}
              rows={10}
              onChange={(e) => setText(e.target.value)}
              className="rounded-lg border border-line px-3 py-2 font-body text-sm text-ink focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Preview</p>
          {preview.isLoading ? <p className="text-sm text-muted">Loading…</p> : <WhatsappBubble text={text} />}
          <p className="text-xs text-muted">Edits here are for this message only. Change the wording for everyone in Settings → Message templates → WhatsApp.</p>
        </div>
      </div>

      {msg ? <p className={clsx("mt-3 text-sm", msg.ok ? "text-sage" : "text-coral")}>{msg.text}</p> : null}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={btn.ghost}>
          Close
        </button>
        <button
          type="button"
          disabled={!text.trim() || badNumber || log.isPending}
          onClick={open}
          className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1EBE5A] disabled:opacity-50"
        >
          Open in WhatsApp
        </button>
      </div>

      {waLog.length ? (
        <section className="mt-4 rounded-lg border border-line">
          <p className="border-b border-line px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">WhatsApp messages for this order</p>
          <ul className="max-h-40 divide-y divide-line overflow-y-auto text-sm">
            {waLog.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="w-32 text-xs text-muted">{new Date(l.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{l.subject.replace(/^WhatsApp: /, "")}</span>
                <span className="text-xs text-muted">{l.to}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Modal>
  );
}
