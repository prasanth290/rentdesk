import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { FleetHealthDTO } from "@aeoncare/shared";

const COLORS = {
  Available: "#4C9A73",
  "Rented out": "#D6584A",
  "Under maintenance": "#E2A33D",
};

export function FleetHealthDonut({ data }: { data: FleetHealthDTO }) {
  const total = data.available + data.rentedOut + data.underMaintenance;
  const chartData = [
    { name: "Available", value: data.available },
    { name: "Rented out", value: data.rentedOut },
    { name: "Under maintenance", value: data.underMaintenance },
  ];

  return (
    <div className="rounded-xl border border-black/5 bg-surface p-5 shadow-sm">
      <h3 className="mb-3 font-heading text-sm font-semibold text-ink">Fleet health</h3>
      <div className="flex items-center gap-4">
        <div className="h-40 w-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={2}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={COLORS[entry.name as keyof typeof COLORS]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number, name) => [`${value} units`, name]} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="flex flex-1 flex-col gap-2 text-sm">
          {chartData.map((entry) => (
            <li key={entry.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-ink">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: COLORS[entry.name as keyof typeof COLORS] }}
                  aria-hidden
                />
                {entry.name}
              </span>
              <span className="num text-muted">
                {entry.value} ({total > 0 ? Math.round((entry.value / total) * 100) : 0}%)
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
