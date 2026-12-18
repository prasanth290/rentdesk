import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TransferStandBy } from "@aeoncare/shared";
import { useTransferReport } from "../../hooks/useDashboard.js";
import { EmptyChart, Loading, PeriodPicker, ReportCard, Segmented, StatTile, dotDate, pct, usePeriod, useChartAnimation } from "./parts.js";

export function TransferReport({ branchId }: { branchId?: number }) {
  const animate = useChartAnimation();
  const period = usePeriod("month");
  const [standBy, setStandBy] = useState<TransferStandBy>("status");
  const { data, isLoading } = useTransferReport({ from: period.from, to: period.to, branchId });

  const rangeText = period.from && period.to ? `${dotDate(period.from)} – ${dotDate(period.to)}` : "All time";
  const empty = <p className="py-6 text-center text-sm text-muted">No transfer orders in this period</p>;
  const standings = data?.standings[standBy] ?? [];

  return (
    <ReportCard
      title="Transfer order report"
      controls={
        <>
          <PeriodPicker period={period} className="w-[320px]" />
          <Link
            to="/inventory/transfers"
            className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-ink hover:bg-background"
          >
            Open list ↗
          </Link>
        </>
      }
    >
      <div className="space-y-3 p-3">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="Open" value={data?.open ?? "—"} />
          <StatTile label={<>In transit <span title="Dispatched, not yet delivered">ⓘ</span></>} value={data?.inTransit ?? "—"} />
          <StatTile label={<>Awaiting delivery <span title="Delivered or partly delivered, not yet received">ⓘ</span></>} value={data?.awaitingDelivery ?? "—"} />
          <StatTile
            label="Completed"
            value={
              <>
                {data?.completed ?? "—"}
                <span className="ml-1.5 text-xs font-medium text-muted">– {data ? pct(data.completed, data.total) : 0}%</span>
              </>
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1.4fr_1fr]">
          <div className="rounded-lg border border-line">
            <h3 className="border-b border-line px-3 py-2.5 text-sm font-semibold text-ink">Orders over time</h3>
            <div className="p-3">
              <p className="text-xs text-muted">{rangeText}</p>
              {isLoading ? (
                <Loading className="mt-2 h-[140px]" />
              ) : !data?.overTime.length ? (
                empty
              ) : (
                <div className="h-[160px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.overTime.map((p) => ({ ...p, label: dotDate(p.date) }))} margin={{ top: 10, right: 4, left: -24, bottom: 0 }}>
                      <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#4B5563" }} tickLine={false} axisLine={{ stroke: "#E5E7EB" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#4B5563" }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "#F3F4F6" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar isAnimationActive={animate} dataKey="count" name="Orders" fill="#2E5BDB" radius={[3, 3, 0, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-line">
            <div className="border-b border-line px-3 py-2.5">
              <h3 className="mb-2 text-sm font-semibold text-ink">Where orders stand</h3>
              <Segmented
                value={standBy}
                onChange={setStandBy}
                options={[
                  { value: "status", label: "Status" },
                  { value: "route", label: "Route" },
                  { value: "sender", label: "Sender" },
                  { value: "receiver", label: "Receiver" },
                ]}
              />
            </div>
            <div className="p-3">
              <p className="text-xs text-muted">
                {data?.total ?? 0} orders · {rangeText}
              </p>
              {!standings.length ? (
                empty
              ) : (
                <ul className="mt-2 space-y-2">
                  {standings.map((s) => (
                    <li key={s.label} className="text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="truncate text-ink">{s.label}</span>
                        <span className="num text-muted">
                          {s.count} · {pct(s.count, data!.total)}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-[#2E5BDB]" style={{ width: `${pct(s.count, data!.total)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </ReportCard>
  );
}
