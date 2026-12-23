import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { diffInDays, formatDDMMYYYY, formatDateTime, todayISO } from "@aeoncare/shared";
import { Header } from "../../../components/layout/Header.js";
import { PageSkeleton } from "../../../components/Placeholders.js";
import { StatusPill } from "../../../components/StatusPill.js";
import { useCancelOrder, useConvertToRentout, useCreateQuotation, useCreateRent, useDeleteRentout, useRentout } from "../../../hooks/useRentouts.js";
import { formatCentsINR } from "@aeoncare/shared";
import { NextStepBar, orderProgress } from "./NextStepBar.js";
import { ConfirmDialog } from "../../../components/ConfirmDialog.js";
import { DetailsTab } from "./DetailsTab.js";
import { LineItemsTab } from "./LineItemsTab.js";
import { DeliverAssetsTab } from "./DeliverAssetsTab.js";
import { PaymentsTab } from "./PaymentsTab.js";
import { ExpensesTab } from "./ExpensesTab.js";
import { DocumentsTab } from "./DocumentsTab.js";
import { ReceiveAssetsTab } from "./ReceiveAssetsTab.js";
import { TasksTab } from "./TasksTab.js";
import { EmailOrderModal } from "./EmailOrderModal.js";
import { WhatsappOrderModal } from "./WhatsappOrderModal.js";
import { useAuth } from "../../../state/authStore.js";

const TABS = ["Details", "Rent items", "Payments", "Deliver assets", "Receive assets", "Expenses", "Tasks", "Documents"] as const;
type Tab = (typeof TABS)[number];

function Chip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <span title={title} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      {children}
    </span>
  );
}

export function RentoutDetailPage({ basePath }: { basePath: "/rentouts" | "/quotations" }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Details");
  const [emailing, setEmailing] = useState(false);
  const [whatsapping, setWhatsapping] = useState(false);
  const { can } = useAuth();
  const { data: rentout, isLoading } = useRentout(id);
  const convertToRentout = useConvertToRentout(id ?? "");
  const cancelOrder = useCancelOrder(id ?? "");
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const deleteOrder = useDeleteRentout();
  const createRent = useCreateRent(id ?? "");
  const createQuotation = useCreateQuotation(id ?? "");

  async function confirmDraft() {
    setActionError(null);
    try {
      if (rentout?.type === "quotation") await createQuotation.mutateAsync();
      else await createRent.mutateAsync();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not confirm this order.");
    }
  }
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function remove() {
    setConfirmDelete(false);
    setActionError(null);
    try {
      await deleteOrder.mutateAsync(id ?? "");
      navigate(basePath);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not delete this order.");
    }
  }

  async function convert() {
    setActionError(null);
    try {
      const created = await convertToRentout.mutateAsync();
      navigate(`/rentouts/${created.id}`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not convert this quotation.");
    }
  }

  async function cancel() {
    setConfirmCancel(false);
    setActionError(null);
    try {
      await cancelOrder.mutateAsync();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not cancel this order.");
    }
  }

  if (isLoading || !rentout) {
    return (
      <>
        <Header title={id ?? ""} subtitle="Loading…" />
        <PageSkeleton label="Loading order" />
      </>
    );
  }

  const duration = Math.max(1, diffInDays(new Date(rentout.rentTo), new Date(rentout.rentFrom)));
  const progress = orderProgress(rentout);
  const { units, delivered, returned } = progress;
  /** Small counts on the tabs, so it's clear where work is waiting. */
  const badge = (t: Tab): { text: string; urgent?: boolean } | null => {
    if (rentout.type !== "rentout" || ["Draft", "Cancelled"].includes(rentout.status)) return null;
    if (t === "Deliver assets" && units > delivered) return { text: `${units - delivered} left`, urgent: rentout.rentFrom.slice(0, 10) <= todayISO() };
    if (t === "Receive assets" && delivered > returned) return { text: `${delivered - returned} out`, urgent: rentout.rentTo.slice(0, 10) < todayISO() };
    if (t === "Payments" && progress.balance > 0) return { text: `${formatCentsINR(progress.balance)} due`, urgent: units > 0 && returned >= units };
    return null;
  };
  // Quotations don't move equipment; the receive tab appears once something has gone out.
  const tabs = TABS.filter((t) => (rentout.type === "quotation" ? t !== "Deliver assets" && t !== "Receive assets" : t !== "Receive assets" || delivered > 0));

  return (
    <>
      <Header
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button type="button" onClick={() => navigate(basePath)} className="text-sm font-normal text-muted hover:text-ink">
              ← {basePath === "/rentouts" ? "Rentouts" : "Quotations"}
            </button>
            <span>{rentout.id}</span>
            <StatusPill status={rentout.status} />
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-1.5">
            <Chip title="Customer">
              <Link to={`/customers/${rentout.customerId}`} className="hover:underline">
                {rentout.customerName}
              </Link>
            </Chip>
            <Chip title="Rent period">
              {formatDateTime(rentout.rentFrom, rentout.rentFromTime)} → {formatDateTime(rentout.rentTo, rentout.rentToTime)} · {duration} day{duration === 1 ? "" : "s"}
            </Chip>
            <Chip title="Booking date">Booked {formatDDMMYYYY(rentout.bookingDate)}</Chip>
            {rentout.transportDate ? (
              <Chip title="Transport date">
                {rentout.transportType ?? "Transport"} {formatDateTime(rentout.transportDate, rentout.transportTime)}
              </Chip>
            ) : null}
            {units ? (
              <Chip title="Units delivered / returned">
                Out {delivered}/{units} · Back {returned}/{units}
              </Chip>
            ) : null}
          </span>
        }
      />

      <NextStepBar
        rentout={rentout}
        progress={progress}
        onGo={(t) => setTab(t)}
        canDeliver={can("deliveries.handle")}
        canEdit={can("rentals.edit")}
        onConfirm={() => void confirmDraft()}
        confirming={createRent.isPending || createQuotation.isPending}
      />

      <div className="mx-3 mt-3 flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface px-3 py-2">
        {/* On phones the tabs are one row that scrolls sideways; the buttons sit on their own row. */}
        <div className="flex flex-wrap items-center gap-1 max-sm:-mx-1 max-sm:w-full max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-1 max-sm:pb-1">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === t ? "bg-primary text-white" : "text-muted hover:bg-background"
            }`}
          >
            {t}
            {(() => {
              const b = badge(t);
              return b ? (
                <span
                  className={`num ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                    tab === t ? "bg-white/20 text-white" : b.urgent ? "bg-coral/15 text-coral" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {b.text}
                </span>
              ) : null;
            })()}
          </button>
        ))}
        </div>
        <span className="ml-auto" />
        {can("rentals.edit") ? (
          <button
            type="button"
            onClick={() => setWhatsapping(true)}
            className="rounded-lg border border-[#25D366]/50 px-3 py-1.5 text-sm font-medium text-[#128C4B] hover:bg-[#25D366]/10"
          >
            WhatsApp
          </button>
        ) : null}
        {can("rentals.edit") ? (
          <button type="button" onClick={() => setEmailing(true)} className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-background">
            Email
          </button>
        ) : null}
        <Link
          to={`${basePath}/${rentout.id}/print`}
          className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-background"
        >
          {rentout.type === "quotation" ? "Print quotation" : "Print invoice"}
        </Link>
        {rentout.type === "quotation" && rentout.convertedToId ? (
          <Link to={`/rentouts/${rentout.convertedToId}`} className="rounded-lg bg-primary-soft px-3 py-1.5 text-sm font-medium text-primary hover:underline">
            Converted to {rentout.convertedToId} →
          </Link>
        ) : null}
        {rentout.type === "quotation" && !rentout.convertedToId && rentout.status !== "Cancelled" && can("rentals.edit") ? (
          <button
            type="button"
            disabled={convertToRentout.isPending}
            onClick={convert}
            className="rounded-lg border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5 disabled:opacity-50"
          >
            Convert to Rentout
          </button>
        ) : null}
        {!["Cancelled", "Completed"].includes(rentout.status) && can("rentals.cancel") ? (
          <button
            type="button"
            disabled={cancelOrder.isPending}
            onClick={() => setConfirmCancel(true)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-coral hover:bg-coral/10 disabled:opacity-50"
          >
            {rentout.type === "quotation" ? "Cancel quotation" : "Cancel order"}
          </button>
        ) : null}
        {rentout.status === "Cancelled" && can("rentals.cancel") ? (
          <button
            type="button"
            disabled={deleteOrder.isPending}
            onClick={() => setConfirmDelete(true)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-coral hover:bg-coral/10 disabled:opacity-50"
          >
            {rentout.type === "quotation" ? "Delete quotation" : "Delete order"}
          </button>
        ) : null}
      </div>
      {rentout.convertedFromId ? (
        <p className="mx-3 mt-2 text-xs text-muted">
          Made from quotation{" "}
          <Link to={`/quotations/${rentout.convertedFromId}`} className="font-medium text-primary hover:underline">
            {rentout.convertedFromId}
          </Link>
        </p>
      ) : null}
      {actionError ? <p className="mx-3 mt-2 rounded-lg bg-[#FBE9E7] px-4 py-2 text-sm text-[#A8382C]">{actionError}</p> : null}
      {confirmCancel ? (
        <ConfirmDialog
          title={rentout.type === "quotation" ? "Cancel this quotation?" : "Cancel this order?"}
          message={
            rentout.type === "quotation"
              ? "The quotation is marked Cancelled. This can't be undone."
              : `The order is marked Cancelled and its items are free for other bookings. Money already received stays recorded${rentout.paid > 0 || rentout.deposited > 0 ? ": give it back from the Payments tab if needed" : ""}. This can't be undone.`
          }
          confirmLabel={rentout.type === "quotation" ? "Cancel quotation" : "Cancel order"}
          cancelLabel={rentout.type === "quotation" ? "Keep quotation" : "Keep order"}
          onConfirm={cancel}
          onCancel={() => setConfirmCancel(false)}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title={rentout.type === "quotation" ? `Delete quotation ${rentout.id}?` : `Delete order ${rentout.id}?`}
          message="It's removed for good, with its items, documents and history. This can't be undone."
          confirmLabel="Delete"
          cancelLabel="Keep it"
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}

      <div className="px-6 py-6">
        {tab === "Details" && <DetailsTab rentout={rentout} />}
        {tab === "Rent items" && <LineItemsTab rentout={rentout} />}
        {tab === "Deliver assets" && <DeliverAssetsTab rentout={rentout} />}
        {tab === "Payments" && <PaymentsTab rentout={rentout} />}
        {tab === "Receive assets" && <ReceiveAssetsTab rentout={rentout} />}
        {tab === "Expenses" && <ExpensesTab rentout={rentout} />}
        {tab === "Tasks" && <TasksTab rentout={rentout} />}
        {tab === "Documents" && <DocumentsTab rentout={rentout} />}
        {emailing ? <EmailOrderModal rentout={rentout} onClose={() => setEmailing(false)} /> : null}
        {whatsapping ? <WhatsappOrderModal rentout={rentout} onClose={() => setWhatsapping(false)} /> : null}
      </div>
    </>
  );
}
