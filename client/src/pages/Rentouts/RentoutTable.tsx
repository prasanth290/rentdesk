import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { RentoutListRowDTO } from "@aeoncare/shared";
import { formatCentsINR, formatDDMMYYYY, formatDateTime } from "@aeoncare/shared";
import { StatusPill } from "../../components/StatusPill.js";
import { Dropdown, MenuItem } from "../../components/Dropdown.js";
import { TableCard, usePagination } from "../../components/table/TableCard.js";

type Row = RentoutListRowDTO;

interface Column {
  key: string;
  label: string;
  align?: "right";
  defaultOn: boolean;
  cell: (r: Row) => ReactNode;
  /** value for the totals row */
  total?: (rows: Row[]) => ReactNode;
}

const money = (c: number) => formatCentsINR(c);
const sum = (rows: Row[], f: (r: Row) => number) => rows.reduce((s, r) => s + f(r), 0);

export const ORDER_COLUMNS: Column[] = [
  {
    key: "customer",
    label: "Customer",
    defaultOn: true,
    cell: (r) => (
      <span className="flex items-center gap-1.5 font-semibold uppercase text-ink">
        {r.customerName}
        <Link
          to={`/customers?q=${encodeURIComponent(r.customerName)}`}
          onClick={(e) => e.stopPropagation()}
          title="Open customer"
          className="text-primary hover:text-primary-dark"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M14 3h7v7M21 3l-9 9" />
            <path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
          </svg>
        </Link>
      </span>
    ),
  },
  { key: "rentFrom", label: "Rent from", defaultOn: true, cell: (r) => <span className="num">{formatDateTime(r.rentFrom, r.rentFromTime)}</span> },
  {
    key: "rentTo",
    label: "Rent to",
    defaultOn: true,
    cell: (r) => (
      <span className="flex items-center gap-2">
        <span className="num">{formatDateTime(r.rentTo, r.rentToTime)}</span>
        <Link to={`/calendar?view=month&date=${r.rentTo.slice(0, 10)}${r.type === "quotation" ? "&show=quotation" : ""}`} onClick={(e) => e.stopPropagation()} title="Show on calendar" className="text-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
        </Link>
      </span>
    ),
  },
  { key: "transport", label: "Transport type", defaultOn: true, cell: (r) => r.transportType?.toLowerCase() ?? "—" },
  { key: "mobile", label: "Mobile", defaultOn: true, cell: (r) => <span className="num">{r.customerMobile ?? "—"}</span> },
  { key: "assigned", label: "Assigned to", defaultOn: true, cell: (r) => r.assignedToName ?? "—" },
  {
    key: "grand",
    label: "Grand total",
    align: "right",
    defaultOn: true,
    cell: (r) => <b className="num">{money(r.grandTotalCents)}</b>,
    total: (rows) => money(sum(rows, (r) => r.grandTotalCents)),
  },
  {
    key: "paid",
    label: "Rent paid",
    align: "right",
    defaultOn: true,
    cell: (r) => <span className="num">{money(r.paidCents)}</span>,
    total: (rows) => money(sum(rows, (r) => r.paidCents)),
  },
  {
    key: "balance",
    label: "Balance / Refund",
    align: "right",
    defaultOn: true,
    cell: (r) => <b className={`num ${r.rentBalanceOrRefundCents < 0 ? "text-coral" : ""}`}>{money(r.rentBalanceOrRefundCents)}</b>,
    total: (rows) => money(sum(rows, (r) => r.rentBalanceOrRefundCents)),
  },
  { key: "status", label: "Status", defaultOn: true, cell: (r) => <StatusPill status={r.status} /> },
  { key: "purpose", label: "Rental purpose", defaultOn: false, cell: (r) => r.rentalPurpose ?? "—" },
  { key: "source", label: "Order source", defaultOn: false, cell: (r) => r.orderSource ?? "—" },
  { key: "referral", label: "Referral person", defaultOn: false, cell: (r) => r.referralPerson ?? "—" },
  { key: "booking", label: "Booking date", defaultOn: false, cell: (r) => <span className="num">{formatDDMMYYYY(r.bookingDate)}</span> },
  {
    key: "shipping",
    label: "Shipping",
    align: "right",
    defaultOn: false,
    cell: (r) => <span className="num">{money(r.shippingAmountCents)}</span>,
    total: (rows) => money(sum(rows, (r) => r.shippingAmountCents)),
  },
  {
    key: "labour",
    label: "Labour",
    align: "right",
    defaultOn: false,
    cell: (r) => <span className="num">{money(r.labourChargesCents)}</span>,
    total: (rows) => money(sum(rows, (r) => r.labourChargesCents)),
  },
  {
    key: "deposit",
    label: "Deposit",
    align: "right",
    defaultOn: false,
    cell: (r) => <span className="num">{money(r.depositTotalCents)}</span>,
    total: (rows) => money(sum(rows, (r) => r.depositTotalCents)),
  },
];

const STORAGE_KEY = "aeoncare.orderColumns";

/** Which optional columns are on; remembered per browser. */
export function useOrderColumns() {
  const [on, setOn] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (Array.isArray(saved)) return saved;
    } catch {
      /* ignore */
    }
    return ORDER_COLUMNS.filter((c) => c.defaultOn).map((c) => c.key);
  });
  const toggle = (key: string) =>
    setOn((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  return { on, toggle };
}

const td = "whitespace-nowrap border-b border-line px-3 py-2.5";
const th = "whitespace-nowrap border-b border-line bg-tablehead px-3 py-3";

export function RentoutTable({ rows, basePath, visible }: { rows: Row[]; basePath: "/rentouts" | "/quotations"; visible: string[] }) {
  const navigate = useNavigate();
  const pg = usePagination(rows, 50);
  const columns = ORDER_COLUMNS.filter((c) => visible.includes(c.key));

  if (rows.length === 0) {
    return <p className="mx-3 mt-3 rounded-xl border border-line bg-surface p-8 text-center text-sm text-muted">No records match the current filters.</p>;
  }

  return (
    <TableCard pagination={pg} hasTotals>
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs font-semibold text-slate-600">
            <th className={`${th} sticky left-0 z-10`}>Number</th>
            {columns.map((c) => (
              <th key={c.key} className={`${th} ${c.align === "right" ? "text-right" : ""}`}>
                {c.label}
              </th>
            ))}
            <th className={`${th} sticky right-0 z-10 text-center shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)]`}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {pg.pageItems.map((r) => (
            <tr key={r.id} className="group cursor-pointer hover:bg-slate-50" onClick={() => navigate(`${basePath}/${r.id}`)}>
              <td className={`${td} sticky left-0 bg-surface font-semibold text-primary group-hover:bg-slate-50`}>{r.id}</td>
              {columns.map((c) => (
                <td key={c.key} className={`${td} ${c.align === "right" ? "text-right" : "text-slate-700"}`}>
                  {c.cell(r)}
                </td>
              ))}
              <td className={`${td} sticky right-0 bg-surface text-center shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)] group-hover:bg-slate-50`} onClick={(e) => e.stopPropagation()}>
                <Dropdown
                  align="right"
                  title="Actions"
                  trigger={() => (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-dark">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <circle cx="12" cy="5" r="1.8" />
                        <circle cx="12" cy="12" r="1.8" />
                        <circle cx="12" cy="19" r="1.8" />
                      </svg>
                    </span>
                  )}
                >
                  {(close) => (
                    <>
                      <MenuItem onClick={() => (close(), navigate(`${basePath}/${r.id}`))}>View details</MenuItem>
                      <MenuItem onClick={() => (close(), window.open(`${basePath}/${r.id}`, "_blank"))}>Open in new tab</MenuItem>
                      <MenuItem onClick={() => (close(), navigator.clipboard?.writeText(r.id))}>Copy number</MenuItem>
                    </>
                  )}
                </Dropdown>
              </td>
            </tr>
          ))}
        </tbody>
        {pg.showTotal ? (
          <tfoot>
            <tr className="text-sm font-bold text-ink">
              <td className="sticky left-0 border-t border-line bg-tablehead px-3 py-2.5">Total</td>
              {columns.map((c) => (
                <td key={c.key} className={`num whitespace-nowrap border-t border-line bg-tablehead px-3 py-2.5 ${c.align === "right" ? "text-right" : ""}`}>
                  {c.total ? c.total(rows) : null}
                </td>
              ))}
              <td className="sticky right-0 border-t border-line bg-tablehead" />
            </tr>
          </tfoot>
        ) : null}
      </table>
    </TableCard>
  );
}
