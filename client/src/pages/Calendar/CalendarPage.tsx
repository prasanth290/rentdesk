import { useState } from "react";
import clsx from "clsx";
import { addDays, addMonths, addWeeks, addYears, format } from "date-fns";
import type { RecordType } from "@aeoncare/shared";
import { Header } from "../../components/layout/Header.js";
import { Dropdown, MenuItem } from "../../components/Dropdown.js";
import { CalendarProvider, useCalendarStore } from "../../state/calendarStore.js";
import { QuickStatusChips, StatusFilterPanel } from "./StatusFilterPanel.js";
import { CreateNewButton } from "./CreateNewButton.js";
import { TimelineView } from "./TimelineView.js";
import { AgendaView } from "./AgendaView.js";
import { DayList, MonthGrid, WeekGrid, parseYmd, viewRange, ymd } from "./CalendarGrid.js";

const SHOW: { type: RecordType; label: string; icon: JSX.Element }[] = [
  {
    type: "rentout",
    label: "Rents",
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4Z" />
      </svg>
    ),
  },
  {
    type: "quotation",
    label: "Quotations",
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M6 3h9l3 3v15H6Z" />
        <path d="M9 12h6M9 16h4" />
      </svg>
    ),
  },
];

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="flex h-8 w-8 items-center justify-center rounded-md text-lg leading-none text-ink hover:bg-background">
      {children}
    </button>
  );
}

function CalendarBody() {
  const { view, setView, date, setDate, recordTypes, toggleRecordType, showTasks, setShowTasks } = useCalendarStore();
  const anchor = parseYmd(date);
  const isGrid = view === "month" || view === "week" || view === "day";
  const gridView = isGrid ? view : "month";

  const step = (dir: 1 | -1) => {
    const next = gridView === "month" ? addMonths(anchor, dir) : gridView === "week" ? addWeeks(anchor, dir) : addDays(anchor, dir);
    setDate(ymd(next));
  };
  const jump = (dir: 1 | -1) => setDate(ymd(gridView === "day" ? addWeeks(anchor, dir) : addYears(anchor, dir)));
  const pickDay = (d: Date) => {
    setDate(ymd(d));
    setView("day");
  };

  const [filtersOpen, setFiltersOpen] = useState(false);
  const { start, end } = viewRange(gridView, anchor);
  const title =
    gridView === "month"
      ? format(anchor, "MMMM yyyy")
      : gridView === "week"
        ? `${format(start, "MMM d")} – ${format(end, start.getMonth() === end.getMonth() ? "d, yyyy" : "MMM d, yyyy")}`
        : format(anchor, "EEEE, d MMMM yyyy");

  return (
    <div className="mx-3 mt-3 flex min-h-[640px] flex-col overflow-hidden rounded-xl border border-line bg-surface lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-3 border-b border-line p-3 lg:w-56 lg:gap-5 lg:border-b-0 lg:border-r">
        <div className="flex gap-2">
          <div className="flex-1">
            <CreateNewButton />
          </div>
          {/* On phones the status list folds away so the calendar gets the width. */}
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className="rounded-lg border border-line px-3 text-sm font-semibold text-ink lg:hidden"
          >
            Status {filtersOpen ? "▴" : "▾"}
          </button>
        </div>
        <QuickStatusChips />
        <div className={clsx(filtersOpen ? "block" : "hidden", "lg:block")}>
          <StatusFilterPanel />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted">Show</span>
            {SHOW.map((s) => {
              const on = recordTypes.includes(s.type);
              return (
                <button
                  key={s.type}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleRecordType(s.type)}
                  title={on && recordTypes.length === 1 ? "At least one must stay on" : undefined}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                    on ? "border-primary bg-primary text-white" : "border-primary/60 bg-surface text-primary hover:bg-primary-soft",
                  )}
                >
                  <span className={clsx("h-1.5 w-1.5 rounded-full", on ? "bg-[#7CC4FF]" : "bg-[#2FB344]")} />
                  {s.icon}
                  {s.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={showTasks}
              onClick={() => setShowTasks(!showTasks)}
              disabled={!isGrid}
              title={isGrid ? undefined : "Tasks show in Month, Week and Day views"}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40",
                showTasks ? "border-[#1F8A3A] bg-[#1F8A3A] text-white" : "border-[#1F8A3A]/60 bg-surface text-[#1F8A3A] hover:bg-[#2FB344]/10",
              )}
            >
              <span className={clsx("h-1.5 w-1.5 rounded-full", showTasks ? "bg-white" : "bg-[#2FB344]")} />
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="4" y="4" width="16" height="16" rx="2" />
                <path d="m8 12 3 3 5-6" />
              </svg>
              Tasks
            </button>
          </div>

          {isGrid ? (
            <div className="flex flex-wrap items-center gap-1 lg:border-l lg:border-line lg:pl-4">
              <NavButton label={gridView === "day" ? "Previous week" : "Previous year"} onClick={() => jump(-1)}>
                «
              </NavButton>
              <NavButton label={`Previous ${gridView}`} onClick={() => step(-1)}>
                ‹
              </NavButton>
              <NavButton label={`Next ${gridView}`} onClick={() => step(1)}>
                ›
              </NavButton>
              <NavButton label={gridView === "day" ? "Next week" : "Next year"} onClick={() => jump(1)}>
                »
              </NavButton>
              <button type="button" onClick={() => setDate(ymd(new Date()))} className="ml-1 rounded-md border border-slate-400 px-3 py-1 text-sm font-semibold text-ink hover:bg-background">
                Today
              </button>
              <label className="relative ml-2 flex cursor-pointer items-center gap-1 text-[15px] font-bold text-ink">
                {title}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M7 10l5 5 5-5Z" />
                </svg>
                <input
                  type={gridView === "month" ? "month" : "date"}
                  aria-label="Jump to date"
                  value={gridView === "month" ? date.slice(0, 7) : date}
                  onChange={(e) => e.target.value && setDate(gridView === "month" ? `${e.target.value}-01` : e.target.value)}
                  onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          ) : (
            <span className="border-l border-line pl-4 text-[15px] font-bold text-ink">{view === "timeline" ? "Asset timeline" : "Agenda"}</span>
          )}

          <div className="ml-auto flex items-center gap-2">
            <div className="flex overflow-hidden rounded-md border border-line">
              {(["month", "week", "day"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} className={clsx("px-3.5 py-1.5 text-sm font-semibold capitalize", view === v ? "bg-primary text-white" : "text-ink hover:bg-background")}>
                  {v}
                </button>
              ))}
            </div>
            <Dropdown
              align="right"
              panelClassName="w-56"
              trigger={(open) => (
                <span className={clsx("inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-400 px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background", open && "bg-background")}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                    <circle cx="16" cy="7" r="2" />
                    <circle cx="10" cy="17" r="2" />
                  </svg>
                  View options
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              )}
            >
              <MenuItem active={isGrid} onClick={() => setView(gridView)}>
                Calendar (month / week / day)
              </MenuItem>
              <MenuItem active={view === "timeline"} onClick={() => setView("timeline")}>
                Asset timeline
              </MenuItem>
              <MenuItem active={view === "agenda"} onClick={() => setView("agenda")}>
                Agenda list
              </MenuItem>
            </Dropdown>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {view === "month" && <MonthGrid anchor={anchor} onPickDay={pickDay} />}
          {view === "week" && <WeekGrid anchor={anchor} onPickDay={pickDay} />}
          {view === "day" && <DayList anchor={anchor} />}
          {view === "timeline" && (
            <div className="p-4">
              <TimelineView />
            </div>
          )}
          {view === "agenda" && (
            <div className="p-4">
              <AgendaView />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CalendarPage() {
  return (
    <>
      <Header title="Calendar" subtitle="Schedule and visualize rentals by date" />
      <CalendarProvider>
        <CalendarBody />
      </CalendarProvider>
    </>
  );
}
