import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { BOOKING_STATUSES } from "@aeoncare/shared";
import type { BookingStatus, CalendarViewMode, RecordType } from "@aeoncare/shared";

interface CalendarState {
  view: CalendarViewMode;
  recordType: RecordType;
  from: string | undefined;
  to: string | undefined;
  statuses: BookingStatus[];
  setView: (view: CalendarViewMode) => void;
  setRecordType: (recordType: RecordType) => void;
  setRange: (from: string | undefined, to: string | undefined) => void;
  toggleStatus: (status: BookingStatus) => void;
  setAllStatuses: (on: boolean) => void;
}

const NONE_SENTINEL = "__none__";

const CalendarContext = createContext<CalendarState | undefined>(undefined);

export function CalendarProvider({ children }: { children: React.ReactNode }) {
  const [params, setParams] = useSearchParams();

  const view = (params.get("view") as CalendarViewMode) || "timeline";
  const recordType = (params.get("recordType") as RecordType) || "rentout";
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
            if (Array.isArray(value)) {
              for (const v of value) next.append(key, v);
            } else {
              next.set(key, value);
            }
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
      recordType,
      from,
      to,
      statuses,
      setView: (v) => update({ view: v }),
      setRecordType: (rt) => update({ recordType: rt }),
      setRange: (f, t) => update({ from: f, to: t }),
      toggleStatus: (status) => {
        const active = new Set(statuses);
        if (active.has(status)) active.delete(status);
        else active.add(status);
        update({ status: active.size === 0 ? [NONE_SENTINEL] : Array.from(active) });
      },
      setAllStatuses: (on) => update({ status: on ? undefined : [NONE_SENTINEL] }),
    }),
    [view, recordType, from, to, statuses, update],
  );

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}

export function useCalendarStore(): CalendarState {
  const ctx = useContext(CalendarContext);
  if (!ctx) throw new Error("useCalendarStore must be used within CalendarProvider");
  return ctx;
}
