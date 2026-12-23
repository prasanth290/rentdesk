import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { BOOKING_STATUSES, CALENDAR_VIEWS } from "@aeoncare/shared";
import type { BookingStatus, CalendarViewMode, RecordType } from "@aeoncare/shared";

interface CalendarState {
  view: CalendarViewMode;
  /** Which kinds of order are shown (at least one). */
  recordTypes: RecordType[];
  /** Anchor day for month/week/day views, YYYY-MM-DD. */
  date: string;
  /** Explicit window for the asset timeline. */
  from: string | undefined;
  to: string | undefined;
  statuses: BookingStatus[];
  showTasks: boolean;
  setShowTasks: (on: boolean) => void;
  setView: (view: CalendarViewMode) => void;
  toggleRecordType: (recordType: RecordType) => void;
  setDate: (date: string) => void;
  setRange: (from: string | undefined, to: string | undefined) => void;
  toggleStatus: (status: BookingStatus) => void;
  setAllStatuses: (on: boolean) => void;
  setStatuses: (statuses: BookingStatus[]) => void;
}

const NONE_SENTINEL = "__none__";

const CalendarContext = createContext<CalendarState | undefined>(undefined);

export function CalendarProvider({ children }: { children: React.ReactNode }) {
  const [params, setParams] = useSearchParams();

  const rawView = params.get("view") as CalendarViewMode | null;
  const view: CalendarViewMode = rawView && (CALENDAR_VIEWS as readonly string[]).includes(rawView) ? rawView : "month";
  const shown = params.getAll("show").filter((t): t is RecordType => t === "rentout" || t === "quotation");
  const recordTypes: RecordType[] = shown.length ? shown : ["rentout"];
  const date = params.get("date") ?? format(new Date(), "yyyy-MM-dd");
  const showTasks = params.get("tasks") === "1";
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const statusParams = params.getAll("status");
  const statuses: BookingStatus[] = statusParams.includes(NONE_SENTINEL)
    ? []
    : statusParams.length > 0
      ? (statusParams as BookingStatus[])
      : [...BOOKING_STATUSES];

  const update = useCallback(
    (patch: Record<string, string | string[] | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            next.delete(key);
            if (value === undefined) continue;
            if (Array.isArray(value)) for (const v of value) next.append(key, v);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const value: CalendarState = useMemo(
    () => ({
      view,
      recordTypes,
      date,
      from,
      to,
      statuses,
      showTasks,
      setShowTasks: (on) => update({ tasks: on ? "1" : undefined }),
      setView: (v) => update({ view: v }),
      toggleRecordType: (rt) => {
        const set = new Set(recordTypes);
        if (set.has(rt)) set.delete(rt);
        else set.add(rt);
        // Never show nothing: turning the last one off is ignored.
        if (set.size) update({ show: Array.from(set) });
      },
      setDate: (d) => update({ date: d }),
      setRange: (f, t) => update({ from: f, to: t }),
      toggleStatus: (status) => {
        const active = new Set(statuses);
        if (active.has(status)) active.delete(status);
        else active.add(status);
        update({ status: active.size === 0 ? [NONE_SENTINEL] : Array.from(active) });
      },
      setAllStatuses: (on) => update({ status: on ? undefined : [NONE_SENTINEL] }),
      setStatuses: (list) => update({ status: list.length ? list : [NONE_SENTINEL] }),
    }),
    // recordTypes/statuses are rebuilt each render from params; key on their contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, recordTypes.join(), date, from, to, statuses.join(), showTasks, update],
  );

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}

export function useCalendarStore(): CalendarState {
  const ctx = useContext(CalendarContext);
  if (!ctx) throw new Error("useCalendarStore must be used within CalendarProvider");
  return ctx;
}
