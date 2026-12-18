import { useState } from "react";
import { BOOKING_STATUSES, type RentoutGroupBy } from "@aeoncare/shared";
import { useCustomers } from "../../hooks/useCustomers.js";
import { useRentoutBreakdown } from "../../hooks/useDashboard.js";
import { CountChart } from "./CountChart.js";
import { ChartToggle, EmptyChart, Loading, PeriodPicker, ReportCard, Segmented, SelectField, usePeriod, type ChartKind } from "./parts.js";

// Order statuses the way people read the lifecycle, busiest-first is noisy when many are zero.
const STATUS_ORDER = ["Ongoing", "Completed", "Overdue", "Draft", "Upcoming", "Delivered", "Partially delivered", "Postponed", "Pending Cancel", "Cancelled"];

export function RentoutReport({ branchId }: { branchId?: number }) {
  const period = usePeriod("month");
  const [customer, setCustomer] = useState("");
  const [groupBy, setGroupBy] = useState<RentoutGroupBy>("status");
  const [kind, setKind] = useState<ChartKind>("hbar");
  const { data: customers = [] } = useCustomers({});

  const { data, isLoading } = useRentoutBreakdown({
    from: period.from,
    to: period.to,
    branchId,
    customerId: customer ? Number(customer) : undefined,
    groupBy,
  });

  // For status, show every status (zeros included) in a stable order, like the reference.
  const slices =
    groupBy === "status" && data
      ? [...STATUS_ORDER, ...BOOKING_STATUSES.filter((s) => !STATUS_ORDER.includes(s))].map((label) => ({
          label,
          count: data.slices.find((s) => s.label === label)?.count ?? 0,
        }))
      : (data?.slices ?? []);

  return (
    <ReportCard
      title="Rentout report"
      controls={
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <PeriodPicker period={period} className="w-[320px]" />
            <SelectField
              label="Customer"
              placeholder="Select customers"
              value={customer}
              onChange={setCustomer}
              options={customers.map((c) => ({ value: String(c.id), label: c.name }))}
              className="w-[170px]"
            />
          </div>
          <Segmented
            value={groupBy}
            onChange={setGroupBy}
            options={[
              { value: "status", label: "Status" },
              { value: "createdBy", label: "Created by" },
              { value: "assignedTo", label: "Assigned to" },
            ]}
          />
        </div>
      }
    >
      <div className="p-4">
        <div className="mb-2 flex items-center">
          <p className="text-xs text-muted">{data ? `${data.total} rentout${data.total === 1 ? "" : "s"} · ${period.name}` : " "}</p>
          <div className="ml-auto">
            <ChartToggle value={kind} onChange={setKind} kinds={["hbar", "donut", "bar"]} />
          </div>
        </div>
        {isLoading ? (
          <Loading className="h-[260px]" />
        ) : !data || data.total === 0 ? (
          <EmptyChart className="h-[260px]" text="No rentouts in this period" />
        ) : (
          <CountChart slices={slices} kind={kind} />
        )}
      </div>
    </ReportCard>
  );
}
