import clsx from "clsx";
import { Header } from "../../components/layout/Header.js";
import { CalendarProvider, useCalendarStore } from "../../state/calendarStore.js";
import { MiniCalendar } from "./MiniCalendar.js";
import { StatusFilterPanel } from "./StatusFilterPanel.js";
import { RentQuotationToggle } from "./RentQuotationToggle.js";
import { CreateNewButton } from "./CreateNewButton.js";
import { TimelineView } from "./TimelineView.js";
import { MonthView } from "./MonthView.js";
import { AgendaView } from "./AgendaView.js";
import type { CalendarViewMode } from "@aeoncare/shared";

const VIEWS: { id: CalendarViewMode; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "month", label: "Month" },
  { id: "agenda", label: "Agenda" },
];

function CalendarBody() {
  const { view, setView, from, setRange } = useCalendarStore();

  return (
    <div className="flex flex-1 gap-6 p-6">
      <aside className="flex w-64 shrink-0 flex-col gap-4">
        <CreateNewButton />
        <RentQuotationToggle />
        <MiniCalendar selected={from ? new Date(from) : undefined} onSelect={(d) => setRange(d.toISOString().slice(0, 10), d.toISOString().slice(0, 10))} />
        <StatusFilterPanel />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex w-fit gap-1 rounded-lg border border-black/10 bg-surface p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              className={clsx("rounded-md px-4 py-1.5 text-sm font-medium", view === v.id ? "bg-primary text-white" : "text-muted")}
            >
              {v.label}
            </button>
          ))}
        </div>

        {view === "timeline" && <TimelineView />}
        {view === "month" && <MonthView />}
        {view === "agenda" && <AgendaView />}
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
