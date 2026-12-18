import { useMemo } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { addDays, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { STATUS_COLORS, type BookingStatus, type CalendarBookingDTO, type RecordType } from "@aeoncare/shared";
import { useCalendarBookings } from "../../hooks/useCalendarBookings.js";
import { useTasks } from "../../hooks/useTasks.js";
import type { TaskDTO } from "@aeoncare/shared";
import { useBranch } from "../../state/branchStore.js";
import { useCalendarStore } from "../../state/calendarStore.js";

/** One order (rentout/quotation) with all of its booked assets. */
interface OrderEvent {
  id: string;
  recordType: RecordType;
  customerName: string;
  status: BookingStatus;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  assets: string[];
}

const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const parseYmd = (s: string) => new Date(`${s}T00:00:00`);

function groupOrders(bookings: CalendarBookingDTO[]): OrderEvent[] {
  const map = new Map<string, OrderEvent>();
  for (const b of bookings) {
    const from = b.rentFrom.slice(0, 10);
    const to = b.rentTo.slice(0, 10);
    const o = map.get(b.bookingId);
    if (!o) {
      map.set(b.bookingId, { id: b.bookingId, recordType: b.recordType, customerName: b.customerName, status: b.status, from, to, assets: [b.assetName] });
    } else {
      if (from < o.from) o.from = from;
      if (to > o.to) o.to = to;
      if (!o.assets.includes(b.assetName)) o.assets.push(b.assetName);
    }
  }
  return [...map.values()].sort((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id));
}

/** The range a view shows, for fetching and for the toolbar title. */
export function viewRange(view: "month" | "week" | "day", anchor: Date) {
  if (view === "month") return { start: startOfWeek(startOfMonth(anchor)), end: endOfWeek(endOfMonth(anchor)) };
  if (view === "week") return { start: startOfWeek(anchor), end: endOfWeek(anchor) };
  return { start: anchor, end: anchor };
}

function useOrders(start: Date, end: Date) {
  const { selectedBranchId } = useBranch();
  const { recordTypes, statuses } = useCalendarStore();
  const { data, isLoading } = useCalendarBookings({
    recordTypes,
    // Pad a day either side so UTC/IST boundaries never drop an order.
    from: addDays(start, -1).toISOString(),
    to: addDays(end, 1).toISOString(),
    status: statuses,
    branchId: selectedBranchId,
  });
  const orders = useMemo(() => groupOrders(data), [data]);
  return { orders, isLoading };
}

/**
 * Give each order a fixed row ("lane") within one week so a multi-day bar stays on the same line
 * every day it covers. Greedy: earliest start first, first lane that is free.
 */
function assignLanes(orders: OrderEvent[], weekStart: string, weekEnd: string): Map<string, number> {
  const inWeek = orders
    .filter((o) => o.from <= weekEnd && o.to >= weekStart)
    .map((o) => ({ o, from: o.from < weekStart ? weekStart : o.from, to: o.to > weekEnd ? weekEnd : o.to }))
    .sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to) || a.o.id.localeCompare(b.o.id));
  const laneEnds: string[] = [];
  const lanes = new Map<string, number>();
  for (const x of inWeek) {
    let lane = laneEnds.findIndex((end) => end < x.from);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = x.to;
    lanes.set(x.o.id, lane);
  }
  return lanes;
}

/** The chips for one day, laid out by lane; returns the hidden count when capped. */
function DayLanes({ orders, lanes, day, compact, cap }: { orders: OrderEvent[]; lanes: Map<string, number>; day: string; compact: boolean; cap?: number }) {
  const active = orders.filter((o) => o.from <= day && o.to >= day);
  const byLane = new Map(active.map((o) => [lanes.get(o.id) ?? 0, o]));
  const maxLane = Math.max(-1, ...active.map((o) => lanes.get(o.id) ?? 0));
  const shownLanes = cap === undefined ? maxLane + 1 : Math.min(maxLane + 1, cap);
  const hidden = active.filter((o) => (lanes.get(o.id) ?? 0) >= shownLanes).length;
  return (
    <>
      {Array.from({ length: shownLanes }, (_, lane) => {
        const o = byLane.get(lane);
        return o ? <Chip key={o.id} o={o} day={day} compact={compact} /> : <div key={`gap-${lane}`} className="h-5" aria-hidden />;
      })}
      {hidden ? <span className="px-1.5 text-[11px] font-semibold text-primary">+{hidden} more</span> : null}
    </>
  );
}

/** Tasks due in the range, grouped by due day (only when the Tasks toggle is on). */
function useTasksByDay(start: Date, end: Date) {
  const { selectedBranchId } = useBranch();
  const { showTasks } = useCalendarStore();
  const { data = [] } = useTasks({ from: ymd(start), to: ymd(end), branchId: selectedBranchId }, showTasks);
  return useMemo(() => {
    const m = new Map<string, TaskDTO[]>();
    if (!showTasks) return m;
    for (const t of data) if (t.dueDate) m.set(t.dueDate, [...(m.get(t.dueDate) ?? []), t]);
    return m;
  }, [data, showTasks]);
}

function TaskChip({ t }: { t: TaskDTO }) {
  const done = t.status === "done";
  return (
    <Link
      to="/tasks"
      title={`Task: ${t.title}${t.assignedToName ? ` · ${t.assignedToName}` : ""}${t.rentoutId ? ` · ${t.rentoutId}` : ""}`}
      className={clsx(
        "flex h-5 items-center gap-1 truncate rounded border px-1.5 text-[11px] font-semibold",
        done ? "border-slate-200 text-slate-400 line-through" : t.overdue ? "border-coral/50 bg-coral/5 text-coral" : "border-[#2FB344]/50 bg-[#2FB344]/5 text-[#1F8A3A]",
      )}
    >
      <span aria-hidden>{done ? "☑" : "☐"}</span>
      <span className="truncate">{t.title}</span>
    </Link>
  );
}

const orderHref = (o: OrderEvent) => `/${o.recordType === "quotation" ? "quotations" : "rentouts"}/${o.id}`;

function Chip({ o, day, compact }: { o: OrderEvent; day: string; compact?: boolean }) {
  const color = STATUS_COLORS[o.status];
  const starts = o.from === day;
  const ends = o.to === day;
  const label = `${o.id} · ${o.customerName}`;
  return (
    <Link
      to={orderHref(o)}
      title={`${label}\n${o.status} · ${format(parseYmd(o.from), "dd MMM")} – ${format(parseYmd(o.to), "dd MMM")}\n${o.assets.join(", ")}`}
      className={clsx(
        "block h-5 truncate px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-white hover:brightness-110",
        starts ? "rounded-l" : "-ml-1.5 pl-3",
        ends ? "rounded-r" : "-mr-1.5",
        o.recordType === "quotation" && "bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.18)_0_6px,transparent_6px_12px)]",
      )}
      style={{ backgroundColor: color }}
    >
      {starts || compact ? label : "\u00a0"}
    </Link>
  );
}

const MAX_PER_DAY = 3;

export function MonthGrid({ anchor, onPickDay }: { anchor: Date; onPickDay: (d: Date) => void }) {
  const { start, end } = viewRange("month", anchor);
  const days = useMemo(() => eachDayOfInterval({ start, end }), [start.getTime(), end.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const { orders, isLoading } = useOrders(start, end);
  const tasksByDay = useTasksByDay(start, end);
  const today = ymd(new Date());
  const weekLanes = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    for (let i = 0; i < days.length; i += 7) m.set(ymd(days[i]), assignLanes(orders, ymd(days[i]), ymd(days[Math.min(i + 6, days.length - 1)])));
    return m;
  }, [orders, days]);

  return (
    <div className="relative grid flex-1 auto-rows-min grid-cols-7 border-l border-t border-line">
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
        <div key={d} className="border-b border-r border-line bg-tablehead py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-600">
          {d}
        </div>
      ))}
      {days.map((day) => {
        const key = ymd(day);
        const inMonth = isSameMonth(day, anchor);
        // A chip shows its label where it starts, and at the start of each week row.
        const weekStart = day.getDay() === 0;
        const lanes = weekLanes.get(ymd(startOfWeek(day)))!;
        return (
          <div key={key} className={clsx("min-h-[112px] border-b border-r border-line p-1", inMonth ? "bg-surface" : "bg-slate-50")}>
            <button
              type="button"
              onClick={() => onPickDay(day)}
              className={clsx(
                "ml-auto flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm hover:bg-primary-soft",
                key === today ? "bg-primary font-bold text-white hover:bg-primary-dark" : inMonth ? "text-ink" : "text-slate-400",
              )}
              aria-label={`Open ${format(day, "d MMMM")}`}
            >
              {format(day, "d")}
            </button>
            <div className="mt-0.5 flex flex-col gap-0.5">
              <DayLanes orders={orders} lanes={lanes} day={key} compact={weekStart} cap={MAX_PER_DAY} />
              {(tasksByDay.get(key) ?? []).slice(0, 2).map((t) => (
                <TaskChip key={`t${t.id}`} t={t} />
              ))}
              {(tasksByDay.get(key)?.length ?? 0) > 2 ? (
                <button type="button" onClick={() => onPickDay(day)} className="px-1.5 text-left text-[11px] font-semibold text-[#1F8A3A] hover:underline">
                  +{tasksByDay.get(key)!.length - 2} tasks
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
      {isLoading ? <span className="absolute right-3 top-2 text-xs text-muted">Loading…</span> : null}
    </div>
  );
}

export function WeekGrid({ anchor, onPickDay }: { anchor: Date; onPickDay: (d: Date) => void }) {
  const { start, end } = viewRange("week", anchor);
  const days = useMemo(() => eachDayOfInterval({ start, end }), [start.getTime(), end.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const { orders } = useOrders(start, end);
  const tasksByDay = useTasksByDay(start, end);
  const today = ymd(new Date());
  const lanes = useMemo(() => assignLanes(orders, ymd(start), ymd(end)), [orders, start.getTime(), end.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid flex-1 grid-cols-7 grid-rows-[auto_1fr] border-l border-t border-line">
      {days.map((day) => {
        const key = ymd(day);
        return (
          <button
            key={key}
            type="button"
            onClick={() => onPickDay(day)}
            className={clsx("border-b border-r border-line py-2 text-center text-xs font-bold uppercase tracking-wide hover:bg-primary-soft", key === today ? "bg-primary-soft text-primary" : "bg-tablehead text-slate-600")}
          >
            {format(day, "EEE M/d")}
          </button>
        );
      })}
      {days.map((day) => {
        const key = ymd(day);
        const dayTasks = tasksByDay.get(key) ?? [];
        const any = orders.some((o) => o.from <= key && o.to >= key) || dayTasks.length > 0;
        return (
          <div key={key} className="min-h-[420px] border-b border-r border-line bg-surface p-1">
            <div className="flex flex-col gap-1">
              <DayLanes orders={orders} lanes={lanes} day={key} compact={day.getDay() === 0} />
              {dayTasks.map((t) => (
                <TaskChip key={`t${t.id}`} t={t} />
              ))}
              {!any ? <p className="mt-4 text-center text-xs text-slate-400">Nothing booked</p> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DayList({ anchor }: { anchor: Date }) {
  const { orders, isLoading } = useOrders(anchor, anchor);
  const tasks = useTasksByDay(anchor, anchor).get(ymd(anchor)) ?? [];
  const { showTasks } = useCalendarStore();
  const key = ymd(anchor);
  const active = orders.filter((o) => o.from <= key && o.to >= key);
  const groups: { title: string; items: OrderEvent[] }[] = [
    { title: "Going out", items: active.filter((o) => o.from === key) },
    { title: "Coming back", items: active.filter((o) => o.to === key && o.from !== key) },
    { title: "Out on rent", items: active.filter((o) => o.from < key && o.to > key) },
  ];

  if (isLoading) return <p className="p-8 text-center text-sm text-muted">Loading…</p>;
  if (!active.length && !tasks.length) return <p className="p-12 text-center text-sm text-muted">Nothing booked on {format(anchor, "EEEE, d MMMM")}.</p>;

  return (
    <div className={clsx("grid flex-1 gap-4 p-4", showTasks ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {showTasks ? (
        <section>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
            Tasks due <span className="text-muted">({tasks.length})</span>
          </h3>
          <div className="flex flex-col gap-1.5">
            {tasks.map((t) => (
              <TaskChip key={t.id} t={t} />
            ))}
            {tasks.length === 0 ? <p className="text-xs text-slate-400">None</p> : null}
          </div>
        </section>
      ) : null}
      {groups.map((g) => (
        <section key={g.title}>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
            {g.title} <span className="text-muted">({g.items.length})</span>
          </h3>
          <div className="flex flex-col gap-2">
            {g.items.map((o) => (
              <Link key={o.id} to={orderHref(o)} className="block rounded-lg border border-line border-l-4 bg-surface p-3 hover:shadow-sm" style={{ borderLeftColor: STATUS_COLORS[o.status] }}>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-primary">{o.id}</span>
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${STATUS_COLORS[o.status]}22`, color: STATUS_COLORS[o.status] }}>
                    {o.status}
                  </span>
                  {o.recordType === "quotation" ? <span className="ml-auto text-[11px] text-muted">Quotation</span> : null}
                </div>
                <p className="mt-1 text-sm font-semibold text-ink">{o.customerName}</p>
                <p className="num text-xs text-muted">
                  {format(parseYmd(o.from), "dd.MM.yyyy")} – {format(parseYmd(o.to), "dd.MM.yyyy")}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600">{o.assets.join(", ")}</p>
              </Link>
            ))}
            {g.items.length === 0 ? <p className="text-xs text-slate-400">None</p> : null}
          </div>
        </section>
      ))}
    </div>
  );
}

export { ymd, parseYmd };
