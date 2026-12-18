import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CountSliceDTO } from "@aeoncare/shared";
import { pct, type ChartKind, useChartAnimation } from "./parts.js";

const BAR = "#2E5BDB";
const PALETTE = ["#2E5BDB", "#3C9A3C", "#E2A33D", "#D6584A", "#8258C9", "#2E8B8B", "#C24C86", "#516B78", "#8C8577", "#3D72C4"];

/** Counts as horizontal bars (with "n · p%" labels), vertical bars, or a donut. */
export function CountChart({
  slices,
  kind,
  colorOf,
  height = 260,
}: {
  slices: CountSliceDTO[];
  kind: ChartKind;
  colorOf?: (label: string, index: number) => string;
  height?: number;
}) {
  const animate = useChartAnimation();
  const total = slices.reduce((s, x) => s + x.count, 0);
  const data = slices.map((s, i) => ({ ...s, pctLabel: s.count ? `${s.count} · ${pct(s.count, total)}%` : "", fill: colorOf?.(s.label, i) ?? BAR }));
  const tick = { fontSize: 11, fill: "#4B5563" };

  if (kind === "donut") {
    const shown = data.filter((d) => d.count > 0).map((d, i) => ({ ...d, fill: colorOf?.(d.label, i) ?? PALETTE[i % PALETTE.length] }));
    return (
      <div className="flex items-center gap-6" style={{ height }}>
        <div className="h-full min-w-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie isAnimationActive={animate} data={shown} dataKey="count" nameKey="label" innerRadius="58%" outerRadius="88%" paddingAngle={1} stroke="none">
                {shown.map((d) => (
                  <Cell key={d.label} fill={d.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="w-56 space-y-1.5 text-xs">
          {shown.map((d) => (
            <li key={d.label} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: d.fill }} />
              <span className="truncate text-ink">{d.label}</span>
              <span className="num ml-auto text-muted">{d.pctLabel}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (kind === "bar") {
    return (
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="label" tick={tick} interval={0} tickLine={false} axisLine={{ stroke: "#E5E7EB" }} height={40} />
            <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: "#F3F4F6" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
            <Bar isAnimationActive={animate} dataKey="count" name="Rentouts" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {data.map((d) => (
                <Cell key={d.label} fill={d.fill} />
              ))}
              <LabelList dataKey="pctLabel" position="top" style={{ fontSize: 10, fill: "#374151" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div style={{ height: Math.max(height, data.length * 24 + 40) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, left: 4, bottom: 0 }}>
          <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" tick={tick} width={120} interval={0} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "#F3F4F6" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          <Bar isAnimationActive={animate} dataKey="count" name="Rentouts" radius={[0, 4, 4, 0]} barSize={14}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.fill} />
            ))}
            <LabelList dataKey="pctLabel" position="right" style={{ fontSize: 10, fill: "#374151" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
