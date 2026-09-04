import { useNavigate } from "react-router-dom";
import type { AttentionStripDTO } from "@aeoncare/shared";
import { todayInKolkata } from "@aeoncare/shared";

function isoDay(offset = 0): string {
  const d = todayInKolkata();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function AttentionStrip({ data }: { data: AttentionStripDTO }) {
  const navigate = useNavigate();
  const today = isoDay();

  const cards = [
    {
      label: "Due out today",
      value: data.dueOutToday,
      accent: "border-primary/30 bg-primary/5 text-primary",
      dot: "bg-primary",
      link: `/calendar?view=agenda&from=${today}&to=${today}`,
    },
    {
      label: "Due back today",
      value: data.dueBackToday,
      accent: "border-amber/30 bg-amber/5 text-amber",
      dot: "bg-amber",
      link: `/calendar?view=agenda&from=${today}&to=${today}`,
    },
    {
      label: "Overdue",
      value: data.overdue,
      accent: "border-coral/30 bg-coral/5 text-coral",
      dot: "bg-coral",
      link: `/rentouts?status=Overdue`,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {cards.map((card) => (
        <button
          key={card.label}
          type="button"
          onClick={() => navigate(card.link)}
          className={`flex items-center justify-between rounded-xl border px-5 py-4 text-left transition-transform hover:-translate-y-0.5 ${card.accent}`}
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wide">{card.label}</p>
            <p className="num text-3xl font-semibold">{card.value}</p>
          </div>
          <span className={`h-2.5 w-2.5 rounded-full ${card.dot}`} aria-hidden />
        </button>
      ))}
    </div>
  );
}
