import { Navigate, useParams } from "react-router-dom";
import { Header } from "../../components/layout/Header.js";
import { useBranch } from "../../state/branchStore.js";
import { StockOverviewTab } from "./StockOverviewTab.js";
import { AdjustmentOrdersTab } from "./AdjustmentOrdersTab.js";
import { TransferOrdersTab } from "./TransferOrdersTab.js";
import { PurchaseOrdersTab } from "./PurchaseOrdersTab.js";
import { ReturnOrdersTab } from "./ReturnOrdersTab.js";

const SECTIONS = {
  stock: { title: "Stock Overview", subtitle: "Quantities on hand, rented and available per branch", Component: StockOverviewTab },
  adjustments: { title: "Adjustment Orders", subtitle: "Stock corrections and initial stock", Component: AdjustmentOrdersTab },
  transfers: { title: "Transfer Orders", subtitle: "Move stock between branches", Component: TransferOrdersTab },
  purchases: { title: "Purchase Orders", subtitle: "Buy stock from suppliers", Component: PurchaseOrdersTab },
  returns: { title: "Return Orders", subtitle: "Return stock to suppliers", Component: ReturnOrdersTab },
} as const;

export type InventorySection = keyof typeof SECTIONS;

export function InventoryPage() {
  const { section } = useParams<{ section: string }>();
  const { selectedBranchId } = useBranch();

  if (!section || !(section in SECTIONS)) return <Navigate to="/inventory/stock" replace />;
  const { title, subtitle, Component } = SECTIONS[section as InventorySection];

  return (
    <>
      <Header title={title} subtitle={subtitle} />
      <Component branchId={selectedBranchId} />
    </>
  );
}
