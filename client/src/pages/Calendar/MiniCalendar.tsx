import { useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import clsx from "clsx";

export function MiniCalendar({ selected, onSelect }: { selected?: Date; onSelect: (date: Date) => void }) {
  const [cursor, setCursor] = useState(selected ?? new Date());

  const gridStart = startOfWeek(startOfMonth(cursor));
  const gridEnd = endOfWeek(endOfMonth(cursor));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <div className="rounded-xl border border-black/5 bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => setCursor((c) => subMonths(c, 1))} className="rounded-md px-2 py-1 text-muted hover:bg-background" aria-label="Previous month">
          ‹
        </button>
        <span className="text-sm font-semibold text-ink">{format(cursor, "MMMM yyyy")}</span>
        <button type="button" onClick={() => setCursor((c) => addMonths(c, 1))} className="rounded-md px-2 py-1 text-muted hover:bg-background" aria-label="Next month">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const inMonth = isSameMonth(day, cursor);
          const isSelected = selected && isSameDay(day, selected);
          const isToday = isSameDay(day, new Date());
          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => onSelect(day)}
              className={clsx(
                "aspect-square rounded-md text-xs num",
                !inMonth && "text-muted/40",
                inMonth && !isSelected && "text-ink hover:bg-background",
                isSelected && "bg-primary text-white",
                isToday && !isSelected && "font-semibold text-primary",
              )}
            >
              {format(day, "d")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
