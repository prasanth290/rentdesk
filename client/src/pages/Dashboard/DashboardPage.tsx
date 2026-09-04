import { useState } from "react";
import { Header } from "../../components/layout/Header.js";
import { useBranch } from "../../state/branchStore.js";
import { useDashboardSummary, useFleetHealth } from "../../hooks/useDashboard.js";
import { AttentionStrip } from "./AttentionStrip.js";
import { KpiRow } from "./KpiRow.js";
import { RevenueTrendChart } from "./RevenueTrendChart.js";
import { FleetHealthDonut } from "./FleetHealthDonut.js";
import { RentoutByStatusList } from "./RentoutByStatusList.js";
import { ExpenseReport } from "./ExpenseReport.js";
import { CreditReport } from "./CreditReport.js";

export function DashboardPage() {
  const { selectedBranchId } = useBranch();
  const { data: summary, isLoading } = useDashboardSummary(selectedBranchId);
  const { data: fleetHealth } = useFleetHealth(selectedBranchId);
  const [showReports, setShowReports] = useState(false);

  return (
    <>
      <Header title="Dashboard" subtitle="Today's operational read" />

      <div className="flex flex-col gap-6 p-6">
        {isLoading || !summary ? (
          <p className="text-sm text-muted">Loading dashboard…</p>
        ) : (
          <>
            <AttentionStrip data={summary.attentionStrip} />
            <KpiRow summary={summary} />
          </>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <RevenueTrendChart />
          </div>
          <div className="flex flex-col gap-4">
            {fleetHealth && <FleetHealthDonut data={fleetHealth} />}
            <RentoutByStatusList />
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowReports((v) => !v)}
            className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
          >
            {showReports ? "Hide" : "Show"} Reports (Expense &amp; Credit)
          </button>
        </div>

        {showReports && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ExpenseReport />
            <CreditReport />
          </div>
        )}
      </div>
    </>
  );
}
