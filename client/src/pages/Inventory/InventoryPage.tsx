import { useState } from "react";
import clsx from "clsx";
import { Header } from "../../components/layout/Header.js";
import { useBranch } from "../../state/branchStore.js";
import { StockOverviewTab } from "./StockOverviewTab.js";
import { AdjustmentOrdersTab } from "./AdjustmentOrdersTab.js";
import { TransferOrdersTab } from "./TransferOrdersTab.js";
import { PurchaseOrdersTab } from "./PurchaseOrdersTab.js";
import { ReturnOrdersTab } from "./ReturnOrdersTab.js";

const TABS = [
  { key: "stock", label: "Stock Overview" },
  { key: "adjustments", label: "Adjustment Orders" },
  { key: "transfers", label: "Transfer Orders" },
  { key: "purchases", label: "Purchase Orders" },
  { key: "returns", label: "Return Orders" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function InventoryPage() {
  const [tab, setTab] = useState<TabKey>("stock");
  const { selectedBranchId } = useBranch();

  return (
    <>
      <Header title="Inventory" subtitle="Stock, adjustments, transfers, purchases and supplier returns" />

      <div className="flex gap-1 border-b border-black/5 bg-surface px-6 pt-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={clsx(
              "rounded-t-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === t.key ? "bg-background text-primary" : "text-muted hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "stock" ? <StockOverviewTab branchId={selectedBranchId} /> : null}
      {tab === "adjustments" ? <AdjustmentOrdersTab branchId={selectedBranchId} /> : null}
      {tab === "transfers" ? <TransferOrdersTab branchId={selectedBranchId} /> : null}
      {tab === "purchases" ? <PurchaseOrdersTab branchId={selectedBranchId} /> : null}
      {tab === "returns" ? <ReturnOrdersTab branchId={selectedBranchId} /> : null}
    </>
  );
}
