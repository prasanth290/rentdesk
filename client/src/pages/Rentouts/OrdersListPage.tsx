import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { BOOKING_STATUSES, STATUS_COLORS, formatDDMMYYYY, type BookingStatus, type RentoutListRowDTO, formatDateTime } from "@aeoncare/shared";
import { chipClass, chipRowClass } from "../../components/ChipGroup.js";
import { EmptyState, TableSkeleton } from "../../components/Placeholders.js";
import { Header } from "../../components/layout/Header.js";
import { Dropdown, IconButton, MenuItem } from "../../components/Dropdown.js";
import { useBranch } from "../../state/branchStore.js";
import { RentoutsFilterProvider, useRentoutsFilter } from "../../state/rentoutsStore.js";
import { useRentouts } from "../../hooks/useRentouts.js";
import { ORDER_COLUMNS, RentoutTable, useOrderColumns } from "./RentoutTable.js";

type OrderType = "rentout" | "quotation";
type DayWindow = "" | "today" | "tomorrow" | "week" | "overdue" | "bytoday";

const WINDOW_LABEL: Record<Exclude<DayWindow, "">, string> = {
  today: "Today",
  tomorrow: "Tomorrow",
  week: "Next 7 days",
  bytoday: "By today",
  overdue: "Overdue",
};

const dayStr = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function inWindow(isoDate: string, w: DayWindow): boolean {
  const day = isoDate.slice(0, 10);
  switch (w) {
    case "":
      return true;
    case "today":
      return day === dayStr(0);
    case "tomorrow":
      return day === dayStr(1);
    case "week":
      return day >= dayStr(0) && day <= dayStr(6);
    case "overdue":
      return day < dayStr(0);
    case "bytoday":
      return day <= dayStr(0);
  }
}

const Chevron = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

function QuickButton({ icon, label, active }: { icon: ReactNode; label: string; active?: boolean }) {
  return (
    <span
      className={clsx(
        "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold shadow-sm",
        active ? "border-primary bg-primary-soft text-primary" : "border-line bg-surface text-ink hover:bg-background",
      )}
    >
      {icon}
      {label}
      <Chevron />
    </span>
  );
}

const OUT_NOW: BookingStatus[] = ["Delivered", "Partially delivered", "Ongoing", "Overdue"];
const NOT_OWING: BookingStatus[] = ["Draft", "Cancelled", "Pending Cancel"];

interface Chip {
  key: string;
  label: string;
  statuses: readonly BookingStatus[];
  delivery?: DayWindow;
  ret?: DayWindow;
  owing?: boolean;
}

/** One-tap views for the questions staff ask most. */
const RENTOUT_CHIPS: Chip[] = [
  { key: "all", label: "All", statuses: [] },
  { key: "handover", label: "To hand over", statuses: ["Upcoming", "Postponed", "Partially delivered"], delivery: "bytoday" },
  { key: "out", label: "Out now", statuses: OUT_NOW },
  { key: "week", label: "Due back this week", statuses: OUT_NOW, ret: "week" },
  { key: "overdue", label: "Overdue", statuses: OUT_NOW, ret: "overdue" },
  { key: "owing", label: "Balance due", statuses: [], owing: true },
  { key: "drafts", label: "Drafts", statuses: ["Draft"] },
];
const QUOTATION_CHIPS: Chip[] = [
  { key: "all", label: "All", statuses: [] },
  { key: "open", label: "Open", statuses: ["Upcoming", "Postponed"] },
  { key: "converted", label: "Converted", statuses: ["Completed"] },
  { key: "drafts", label: "Drafts", statuses: ["Draft"] },
  { key: "cancelled", label: "Cancelled", statuses: ["Cancelled"] },
];

function QuickChips({ chips, activeKey, onPick }: { chips: Chip[]; activeKey?: string; onPick: (c: Chip) => void }) {
  return (
    <div className={clsx("w-full", chipRowClass)}>
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-pressed={activeKey === c.key}
          onClick={() => onPick(c)}
          className={chipClass(activeKey === c.key)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

function exportCsv(rows: RentoutListRowDTO[], type: OrderType) {
  const header = ["Number", "Customer", "Mobile", "Rent from", "Rent to", "Transport type", "Assigned to", "Grand total", "Rent paid", "Balance / Refund", "Status"];
  const body = rows.map((r) => [
    r.id,
    r.customerName,
    r.customerMobile ?? "",
    formatDateTime(r.rentFrom, r.rentFromTime),
    formatDateTime(r.rentTo, r.rentToTime),
    r.transportType ?? "",
    r.assignedToName ?? "",
    (r.grandTotalCents / 100).toFixed(2),
    (r.paidCents / 100).toFixed(2),
    (r.rentBalanceOrRefundCents / 100).toFixed(2),
    r.status,
  ]);
  const csv = [header, ...body].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${type}s-${dayStr(0)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function OrdersListInner({ type }: { type: OrderType }) {
  const { selectedBranchId } = useBranch();
  const { statuses, q, searchOnAssets, setStatuses, toggleStatus, setQ, setSearchOnAssets } = useRentoutsFilter();
  const [params] = useSearchParams();
  const fromLink = (v: string | null, allowed: DayWindow[]) => (allowed.includes(v as DayWindow) ? (v as DayWindow) : "");
  const [delivery, setDelivery] = useState<DayWindow>(() => fromLink(params.get("delivery"), ["today", "tomorrow", "week", "bytoday"]));
  const [ret, setRet] = useState<DayWindow>(() => fromLink(params.get("return"), ["today", "tomorrow", "week", "overdue"]));
  const columns = useOrderColumns();

  const { data = [], isLoading } = useRentouts({
    type,
    status: statuses,
    branchId: selectedBranchId,
    q: q || undefined,
    searchOnAssets: type === "rentout" ? searchOnAssets : undefined,
  });

  const [owing, setOwing] = useState(false);
  const rows = useMemo(
    () => data.filter((r) => inWindow(r.rentFrom, delivery) && inWindow(r.rentTo, ret) && (!owing || (r.rentBalanceOrRefundCents > 0 && !NOT_OWING.includes(r.status)))),
    [data, delivery, ret, owing],
  );

  const chips = type === "rentout" ? RENTOUT_CHIPS : QUOTATION_CHIPS;
  const same = (a: readonly BookingStatus[]) => a.length === statuses.length && a.every((x) => statuses.includes(x));
  const activeChip = chips.find((c) => same(c.statuses) && (c.delivery ?? "") === delivery && (c.ret ?? "") === ret && !!c.owing === owing)?.key;
  const applyChip = (c: Chip) => {
    setStatuses([...c.statuses]);
    setDelivery(c.delivery ?? "");
    setRet(c.ret ?? "");
    setOwing(!!c.owing);
  };

  const isRentout = type === "rentout";
  const title = isRentout ? "Rentouts" : "Quotations";

  return (
    <>
      <Header
        title={title}
        subtitle={isRentout ? "Active and past equipment bookings" : "Quotes awaiting confirmation"}
        actions={
          <div className="flex flex-wrap items-start gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="relative">
                <input
                  type="search"
                  placeholder=" "
                  value={q ?? ""}
                  onChange={(e) => setQ(e.target.value || undefined)}
                  className="peer h-10 w-56 rounded-lg border border-slate-300 bg-surface pl-3 pr-9 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 bg-surface px-1 text-sm text-muted transition-all peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-[:not(:placeholder-shown)]:-top-2 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px]">
                  Search
                </span>
                <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </div>
              {isRentout ? (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <span className={clsx("relative h-4 w-7 rounded-full transition-colors", searchOnAssets ? "bg-primary" : "bg-slate-300")}>
                    <span className={clsx("absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all", searchOnAssets ? "left-3.5" : "left-0.5")} />
                  </span>
                  <input type="checkbox" className="sr-only" checked={searchOnAssets} onChange={(e) => setSearchOnAssets(e.target.checked)} />
                  Search on assets also
                </label>
              ) : null}
            </div>

            <Link to={`/${type}s/new`} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">
              <span className="text-lg leading-none">+</span> {isRentout ? "Rentout" : "Quotation"}
            </Link>
          </div>
        }
      />

      <div className="mx-3 mt-3 flex flex-wrap items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <QuickChips chips={chips} activeKey={activeChip} onPick={applyChip} />

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-semibold text-muted">More filters</span>

          <Dropdown
            trigger={() => (
              <QuickButton
                active={statuses.length > 0}
                label={statuses.length ? `${statuses.length} status${statuses.length > 1 ? "es" : ""}` : "Filtered orders"}
                icon={
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
                  </svg>
                }
              />
            )}
            panelClassName="w-56"
          >
            <div className="max-h-80 overflow-y-auto py-1">
              <MenuItem onClick={() => setStatuses([])} active={statuses.length === 0}>
                All statuses
              </MenuItem>
              {BOOKING_STATUSES.map((s: BookingStatus) => (
                <label key={s} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-background">
                  <input type="checkbox" className="h-4 w-4 accent-primary" checked={statuses.includes(s)} onChange={() => toggleStatus(s)} />
                  <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[s] }} />
                  {s}
                </label>
              ))}
            </div>
          </Dropdown>

          {isRentout ? (
            <>
              <Dropdown
                trigger={() => (
                  <QuickButton
                    active={!!delivery}
                    label={delivery ? `Delivery · ${WINDOW_LABEL[delivery]}` : "Delivery"}
                    icon={
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <rect x="2" y="7" width="12" height="9" rx="1" />
                        <path d="M14 10h4l3 3v3h-7" />
                        <circle cx="6" cy="18" r="1.5" />
                        <circle cx="17" cy="18" r="1.5" />
                      </svg>
                    }
                  />
                )}
              >
                {(close) => (
                  <>
                    {(["", "today", "tomorrow", "week"] as DayWindow[]).map((w) => (
                      <MenuItem key={w} active={delivery === w} onClick={() => (setDelivery(w), close())}>
                        {w ? `Going out ${WINDOW_LABEL[w as Exclude<DayWindow, "">].toLowerCase()}` : "Any delivery date"}
                      </MenuItem>
                    ))}
                  </>
                )}
              </Dropdown>
              <Dropdown
                trigger={() => (
                  <QuickButton
                    active={!!ret}
                    label={ret ? `Return · ${WINDOW_LABEL[ret]}` : "Return"}
                    icon={
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <path d="M9 14 4 9l5-5" />
                        <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
                      </svg>
                    }
                  />
                )}
              >
                {(close) => (
                  <>
                    {(["", "today", "tomorrow", "week", "overdue"] as DayWindow[]).map((w) => (
                      <MenuItem key={w} active={ret === w} onClick={() => (setRet(w), close())}>
                        {w ? `Due back ${WINDOW_LABEL[w as Exclude<DayWindow, "">].toLowerCase()}` : "Any return date"}
                      </MenuItem>
                    ))}
                  </>
                )}
              </Dropdown>
            </>
          ) : null}

          {statuses.length || delivery || ret || owing ? (
            <button
              type="button"
              onClick={() => {
                setStatuses([]);
                setDelivery("");
                setRet("");
                setOwing(false);
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Clear
            </button>
          ) : null}
        </div>

        <div className="ml-auto flex items-center gap-2 pt-0.5">
          <IconButton title="Export to CSV" tone="green" onClick={() => exportCsv(rows, type)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
          </IconButton>
          <Dropdown
            align="right"
            title="Columns"
            panelClassName="w-56"
            trigger={() => (
              <IconButton title="Choose columns">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M9 4v16M15 4v16" />
                </svg>
              </IconButton>
            )}
          >
            <p className="px-3 pb-1 pt-1.5 text-xs font-semibold text-muted">Columns</p>
            <div className="max-h-80 overflow-y-auto">
              {ORDER_COLUMNS.map((c) => (
                <label key={c.key} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-background">
                  <input type="checkbox" className="h-4 w-4 accent-primary" checked={columns.on.includes(c.key)} onChange={() => columns.toggle(c.key)} />
                  {c.label}
                </label>
              ))}
            </div>
          </Dropdown>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton cols={8} label={`Loading ${title.toLowerCase()}`} />
      ) : rows.length === 0 ? (
        statuses.length || delivery || ret || owing || q ? (
          <EmptyState
            title={`No ${title.toLowerCase()} match these filters`}
            body="Try another chip or clear the filters to see everything."
            onClear={() => {
              setStatuses([]);
              setDelivery("");
              setRet("");
              setOwing(false);
              setQ(undefined);
            }}
          />
        ) : (
          <EmptyState
            title={isRentout ? "No rentouts yet" : "No quotations yet"}
            body={isRentout ? "A rentout books items for a customer and tracks hand-over, return and payment." : "Send a priced quote first; convert it to a rentout when the customer agrees."}
            action={{ label: isRentout ? "+ New rentout" : "+ New quotation", to: `/${type}s/new` }}
          />
        )
      ) : (
        <RentoutTable rows={rows} basePath={`/${type}s` as "/rentouts" | "/quotations"} visible={columns.on} />
      )}
    </>
  );
}

export function OrdersListPage({ type }: { type: OrderType }) {
  return (
    <RentoutsFilterProvider>
      <OrdersListInner type={type} />
    </RentoutsFilterProvider>
  );
}
