import { useNavigate } from "react-router-dom";
import type { RentoutListRowDTO } from "@aeoncare/shared";
import { formatCentsINR, formatDDMMYYYY } from "@aeoncare/shared";
import { StatusPill } from "../../components/StatusPill.js";

const COLUMNS = [
  "Number",
  "Rental purpose",
  "Rent from",
  "Rent to",
  "Transport type",
  "Customer",
  "Mobile",
  "Assigned to",
  "Grand total",
  "Rent paid",
  "Balance / Refund",
  "Status",
  "Order source",
  "Referral person",
  "Booking date",
  "Shipping",
  "Labour",
  "Deposit",
  "Actions",
];

export function RentoutTable({ rows, basePath }: { rows: RentoutListRowDTO[]; basePath: "/rentouts" | "/quotations" }) {
  const navigate = useNavigate();

  const sumGrandTotal = rows.reduce((s, r) => s + r.grandTotalCents, 0);
  const sumPaid = rows.reduce((s, r) => s + r.paidCents, 0);
  const sumBalance = rows.reduce((s, r) => s + r.rentBalanceOrRefundCents, 0);

  if (rows.length === 0) {
    return <p className="p-8 text-center text-sm text-muted">No records match the current filters.</p>;
  }

  return (
    <div className="overflow-x-auto px-6 pb-6">
      <table className="w-full min-w-[1700px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs font-medium uppercase tracking-wide text-muted">
            {COLUMNS.map((col) => (
              <th key={col} className="whitespace-nowrap border-b border-black/5 bg-background px-3 py-2">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className="cursor-pointer hover:bg-background/60"
              onClick={() => navigate(`${basePath}/${r.id}`)}
            >
              <td className="whitespace-nowrap border-b border-black/5 px-3 py-2 font-medium text-primary">{r.id}</td>
              <td className="max-w-[200px] whitespace-normal border-b border-black/5 px-3 py-2 text-ink">
                {r.rentalPurpose ?? "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">{formatDDMMYYYY(r.rentFrom)}</td>
              <td className="num border-b border-black/5 px-3 py-2">{formatDDMMYYYY(r.rentTo)}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{r.transportType ?? "—"}</td>
              <td className="whitespace-nowrap border-b border-black/5 px-3 py-2 font-medium text-ink">{r.customerName}</td>
              <td className="num border-b border-black/5 px-3 py-2 text-muted">{r.customerMobile ?? "—"}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{r.assignedToName ?? "—"}</td>
              <td className="num border-b border-black/5 px-3 py-2 font-medium">{formatCentsINR(r.grandTotalCents)}</td>
              <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(r.paidCents)}</td>
              <td
                className={`num border-b border-black/5 px-3 py-2 font-medium ${r.rentBalanceOrRefundCents < 0 ? "text-coral" : "text-ink"}`}
              >
                {formatCentsINR(r.rentBalanceOrRefundCents)}
              </td>
              <td className="border-b border-black/5 px-3 py-2">
                <StatusPill status={r.status} />
              </td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{r.orderSource ?? "—"}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{r.referralPerson ?? "—"}</td>
              <td className="num border-b border-black/5 px-3 py-2">{formatDDMMYYYY(r.bookingDate)}</td>
              <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(r.shippingAmountCents)}</td>
              <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(r.labourChargesCents)}</td>
              <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(r.depositTotalCents)}</td>
              <td className="border-b border-black/5 px-3 py-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`${basePath}/${r.id}`);
                  }}
                  className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                >
                  Open
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="text-sm font-semibold text-ink">
            <td colSpan={8} className="border-t border-black/10 px-3 py-2 text-right text-xs uppercase tracking-wide text-muted">
              Totals
            </td>
            <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(sumGrandTotal)}</td>
            <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(sumPaid)}</td>
            <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(sumBalance)}</td>
            <td colSpan={8} className="border-t border-black/10 px-3 py-2" />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
