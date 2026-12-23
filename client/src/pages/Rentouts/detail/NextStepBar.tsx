import type { ReactNode } from "react";
import clsx from "clsx";
import { formatCentsINR, formatDDMMYYYY, todayISO, type RentoutDTO } from "@aeoncare/shared";

type GoTab = "Rent items" | "Payments" | "Deliver assets" | "Receive assets";

export interface OrderProgress {
  units: number;
  delivered: number;
  returned: number;
  /** Rent still owed (negative: owed back to the customer). */
  balance: number;
  /** Deposit still to take. */
  depositDue: number;
}

export function orderProgress(r: RentoutDTO): OrderProgress {
  const units = r.lineItems.reduce((n, li) => n + li.qty, 0);
  const delivered = r.lineItems.reduce((n, li) => n + Math.min(li.qty, li.deliveredQty ?? 0), 0);
  const returned = r.lineItems.reduce((n, li) => n + Math.min(li.qty, li.returnedQty ?? 0), 0);
  const grand = r.pricing?.grandTotalCents ?? 0;
  const depositTotal = r.pricing?.depositTotalCents ?? 0;
  return { units, delivered, returned, balance: grand - r.paid, depositDue: Math.max(0, depositTotal - r.deposited) };
}

/**
 * One line under the order header: where the order stands and the one thing to do next,
 * with a button that opens the right tab.
 */
export function NextStepBar({
  rentout: r,
  progress: p,
  onGo,
  canDeliver,
  canEdit,
  onConfirm,
  confirming,
}: {
  rentout: RentoutDTO;
  progress: OrderProgress;
  onGo: (t: GoTab) => void;
  canDeliver: boolean;
  canEdit: boolean;
  /** Confirms a draft (Create rent / Create quotation). */
  onConfirm: () => void;
  confirming: boolean;
}) {
  const today = todayISO();
  const from = r.rentFrom.slice(0, 10);
  const to = r.rentTo.slice(0, 10);
  const facts: ReactNode[] = [];
  let step: { text: ReactNode; tone: "blue" | "amber" | "red" | "green" | "grey"; action?: { label: string; tab?: GoTab; confirm?: boolean } } | null = null;

  const money = p.balance > 0 ? `${formatCentsINR(p.balance)} due` : p.balance < 0 ? `${formatCentsINR(-p.balance)} to refund` : r.pricing?.grandTotalCents ? "Paid in full" : null;

  if (r.status === "Draft" && r.type === "quotation") {
    step = p.units
      ? { text: "Draft quotation: confirm it to send it to the customer.", tone: "grey", action: canEdit ? { label: "Confirm quotation", confirm: true } : undefined }
      : { text: "Draft quotation with no items yet.", tone: "grey", action: { label: "Add items", tab: "Rent items" } };
  } else if (r.type === "quotation") {
    if (r.status === "Cancelled") step = { text: "This quotation was cancelled.", tone: "grey" };
    else if (r.convertedToId) step = { text: `Accepted: became order ${r.convertedToId}.`, tone: "green" };
    else if (!p.units) step = { text: "Add items to price this quotation.", tone: "blue", action: { label: "Add items", tab: "Rent items" } };
    else step = { text: `Quotation for ${formatCentsINR(r.pricing?.grandTotalCents ?? 0)}. Send it, or convert it when the customer agrees.`, tone: "blue" };
  } else if (r.status === "Cancelled") {
    step = { text: "This order was cancelled.", tone: "grey" };
  } else if (r.status === "Draft") {
    step = p.units
      ? { text: "Draft: confirm the order to book the items and start the rental.", tone: "grey", action: canEdit ? { label: "Confirm order", confirm: true } : undefined }
      : { text: "Draft with no items yet.", tone: "grey", action: { label: "Add items", tab: "Rent items" } };
  } else if (!p.units) {
    step = { text: "No items on this order yet.", tone: "amber", action: { label: "Add items", tab: "Rent items" } };
  } else if (p.delivered < p.units) {
    const left = p.units - p.delivered;
    const late = from < today;
    step = {
      text: (
        <>
          Hand over {left} unit{left === 1 ? "" : "s"} ·{" "}
          {late ? <b>was due {formatDDMMYYYY(from)}</b> : from === today ? <b>today</b> : `on ${formatDDMMYYYY(from)}`}
        </>
      ),
      tone: late ? "red" : "blue",
      action: canDeliver ? { label: "Deliver", tab: "Deliver assets" } : undefined,
    };
  } else if (p.returned < p.units) {
    const out = p.units - p.returned;
    const late = to < today;
    step = {
      text: (
        <>
          {out} unit{out === 1 ? "" : "s"} with the customer · {late ? <b>overdue since {formatDDMMYYYY(to)}</b> : to === today ? <b>due back today</b> : `due back ${formatDDMMYYYY(to)}`}
        </>
      ),
      tone: late ? "red" : "amber",
      action: canDeliver ? { label: "Receive", tab: "Receive assets" } : undefined,
    };
  } else if (p.balance > 0) {
    step = { text: <>Everything is back · <b>{formatCentsINR(p.balance)}</b> still to collect</>, tone: "amber", action: { label: "Take payment", tab: "Payments" } };
  } else if (r.deposited > 0) {
    step = { text: <>Everything is back · deposit of <b>{formatCentsINR(r.deposited)}</b> still held</>, tone: "amber", action: { label: "Return deposit", tab: "Payments" } };
  } else {
    step = { text: "All done: everything is back and settled.", tone: "green" };
  }

  if (r.type === "rentout" && r.status !== "Cancelled") {
    if (money) facts.push(<span className={p.balance > 0 ? "font-semibold text-ink" : ""}>{money}</span>);
    if (p.depositDue > 0 && p.returned < p.units) facts.push(<span>Deposit {formatCentsINR(p.depositDue)} not taken</span>);
    else if (r.deposited > 0 && p.returned < p.units) facts.push(<span>Deposit {formatCentsINR(r.deposited)} held</span>);
  }

  const TONE = {
    blue: "border-primary/25 bg-primary-soft/60",
    amber: "border-amber/40 bg-amber/10",
    red: "border-coral/40 bg-coral/10",
    green: "border-sage/40 bg-sage/10",
    grey: "border-line bg-surface",
  };
  const DOT = { blue: "bg-primary", amber: "bg-amber", red: "bg-coral", green: "bg-sage", grey: "bg-slate-400" };

  return (
    <div className={clsx("mx-3 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-2.5 text-sm", TONE[step.tone])}>
      <span className={clsx("h-2.5 w-2.5 shrink-0 rounded-full", DOT[step.tone])} aria-hidden />
      <span className="text-ink">{step.text}</span>
      {facts.length ? (
        <span className="flex flex-wrap items-center gap-x-3 text-muted">
          {facts.map((f, i) => (
            <span key={i} className="flex items-center gap-3">
              <span aria-hidden className="text-slate-300">
                |
              </span>
              {f}
            </span>
          ))}
        </span>
      ) : null}
      {step.action ? (
        <button
          type="button"
          disabled={step.action.confirm && confirming}
          onClick={() => (step!.action!.confirm ? onConfirm() : step!.action!.tab && onGo(step!.action!.tab))}
          className="ml-auto rounded-lg bg-primary px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-50"
        >
          {step.action.confirm && confirming ? "Confirming…" : `${step.action.label} →`}
        </button>
      ) : null}
    </div>
  );
}
