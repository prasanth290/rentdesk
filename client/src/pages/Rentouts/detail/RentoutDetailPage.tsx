import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { diffInDays, formatDDMMYYYY } from "@aeoncare/shared";
import { Header } from "../../../components/layout/Header.js";
import { StatusPill } from "../../../components/StatusPill.js";
import { useConvertToRentout, useRentout } from "../../../hooks/useRentouts.js";
import { DetailsTab } from "./DetailsTab.js";
import { LineItemsTab } from "./LineItemsTab.js";
import { DeliverAssetsTab } from "./DeliverAssetsTab.js";
import { PaymentsTab } from "./PaymentsTab.js";
import { ExpensesTab } from "./ExpensesTab.js";
import { DocumentsTab } from "./DocumentsTab.js";

const TABS = ["Details", "Rent items", "Deliver assets", "Payments", "Expenses", "Documents"] as const;
type Tab = (typeof TABS)[number];

export function RentoutDetailPage({ basePath }: { basePath: "/rentouts" | "/quotations" }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Details");
  const { data: rentout, isLoading } = useRentout(id);
  const convertToRentout = useConvertToRentout(id ?? "");

  async function convert() {
    const created = await convertToRentout.mutateAsync();
    navigate(`/rentouts/${created.id}`);
  }

  if (isLoading || !rentout) {
    return (
      <>
        <Header title={id ?? ""} subtitle="Loading…" />
        <p className="p-8 text-center text-sm text-muted">Loading…</p>
      </>
    );
  }

  const duration = Math.max(1, diffInDays(new Date(rentout.rentTo), new Date(rentout.rentFrom)));

  return (
    <>
      <Header
        title={
          <span className="flex items-center gap-3">
            <button type="button" onClick={() => navigate(basePath)} className="text-sm font-normal text-muted hover:text-ink">
              ← {basePath === "/rentouts" ? "Rentouts" : "Quotations"}
            </button>
            <span>{rentout.id}</span>
            <StatusPill status={rentout.status} />
          </span>
        }
        subtitle={`${rentout.customerName} · ${formatDDMMYYYY(rentout.rentFrom)} – ${formatDDMMYYYY(rentout.rentTo)} (${duration}d) · Booked ${formatDDMMYYYY(rentout.bookingDate)}`}
      />

      <div className="flex items-center gap-1 mx-3 mt-3 rounded-xl border border-line bg-surface px-3 py-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === t ? "bg-primary text-white" : "text-muted hover:bg-background"
            }`}
          >
            {t}
          </button>
        ))}
        <Link
          to={`${basePath}/${rentout.id}/print`}
          className="ml-auto rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-background"
        >
          {rentout.type === "quotation" ? "Print quotation" : "Print invoice"}
        </Link>
        {rentout.type === "quotation" && (
          <button
            type="button"
            disabled={convertToRentout.isPending}
            onClick={convert}
            className="rounded-lg border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5 disabled:opacity-50"
          >
            Convert to Rentout
          </button>
        )}
      </div>

      <div className="px-6 py-6">
        {tab === "Details" && <DetailsTab rentout={rentout} />}
        {tab === "Rent items" && <LineItemsTab rentout={rentout} />}
        {tab === "Deliver assets" && <DeliverAssetsTab rentout={rentout} />}
        {tab === "Payments" && <PaymentsTab rentout={rentout} />}
        {tab === "Expenses" && <ExpensesTab rentout={rentout} />}
        {tab === "Documents" && <DocumentsTab rentout={rentout} />}
      </div>
    </>
  );
}
