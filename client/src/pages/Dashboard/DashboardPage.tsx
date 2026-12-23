import { Header } from "../../components/layout/Header.js";
import { useBranch } from "../../state/branchStore.js";
import { KpiStrip } from "./KpiStrip.js";
import { RevenueReport } from "./RevenueReport.js";
import { RentoutReport } from "./RentoutReport.js";
import { TransferReport } from "./TransferReport.js";
import { ExpensesCard } from "./ExpensesCard.js";
import { CreditReportCard } from "./CreditReportCard.js";
import { GettingStarted } from "./GettingStarted.js";
import { TodayPanel } from "./TodayPanel.js";

export function DashboardPage() {
  const { selectedBranchId } = useBranch();

  return (
    <>
      <Header title="Dashboard" subtitle="Rentals, revenue, stock and spending at a glance" />
      <div className="flex flex-col gap-3 p-3">
        <TodayPanel branchId={selectedBranchId} />
        <GettingStarted />
        <KpiStrip branchId={selectedBranchId} />
        <RevenueReport branchId={selectedBranchId} />
        <div className="grid grid-cols-1 items-start gap-3 2xl:grid-cols-2">
          <RentoutReport branchId={selectedBranchId} />
          <TransferReport branchId={selectedBranchId} />
          <ExpensesCard />
          <CreditReportCard />
        </div>
      </div>
    </>
  );
}
