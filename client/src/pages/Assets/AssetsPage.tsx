import { useState } from "react";
import clsx from "clsx";
import { Header } from "../../components/layout/Header.js";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { useBranch } from "../../state/branchStore.js";
import { useAssets, useCategories, useDeleteAsset } from "../../hooks/useAssets.js";
import { AssetGrid } from "./AssetGrid.js";
import { AssetTable } from "./AssetTable.js";
import { AssetWizard } from "./wizard/AssetWizard.js";
import type { AssetDTO } from "@aeoncare/shared";
import { formatCentsINR } from "@aeoncare/shared";

type ViewMode = "grid" | "table";

export function AssetsPage() {
  const { selectedBranchId } = useBranch();
  const [view, setView] = useState<ViewMode>("grid");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [availability, setAvailability] = useState<"available" | "full" | undefined>(undefined);
  const [showRevenue, setShowRevenue] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetDTO | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<AssetDTO | undefined>(undefined);

  const { data: categories = [] } = useCategories();
  const { data: assets = [], isLoading } = useAssets({
    search: search || undefined,
    categoryId,
    branchId: selectedBranchId,
    availability,
  });
  const deleteAsset = useDeleteAsset();

  function openCreate() {
    setEditingAsset(undefined);
    setWizardOpen(true);
  }

  function openEdit(asset: AssetDTO) {
    setEditingAsset(asset);
    setWizardOpen(true);
  }

  function handleDelete(asset: AssetDTO) {
    setPendingDelete(asset);
  }

  function confirmDelete() {
    if (pendingDelete) deleteAsset.mutate(pendingDelete.id);
    setPendingDelete(undefined);
  }

  const totalRevenueCents = assets.reduce((sum, a) => {
    const day = a.calculationMethods.find((m) => m.method === "Day")?.priceWithGstCents ?? 0;
    return sum + day * (a.totalRentals ?? 0);
  }, 0);

  return (
    <>
      <Header title="Assets" subtitle="Equipment catalog, pricing and stock" />

      <div className="flex flex-col gap-4 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            placeholder="Search assets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
          />

          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            + Asset
          </button>

          <button
            type="button"
            onClick={() => setShowRevenue((v) => !v)}
            className={clsx(
              "rounded-lg border px-3 py-2 text-sm font-medium",
              showRevenue ? "border-primary bg-primary/10 text-primary" : "border-black/10 text-ink",
            )}
          >
            Show total revenue
          </button>

          <button type="button" className="rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-ink">
            Export
          </button>

          <div className="ml-auto flex items-center gap-1 rounded-lg border border-black/10 p-1">
            <button
              type="button"
              onClick={() => setView("grid")}
              className={clsx("rounded-md px-3 py-1.5 text-sm font-medium", view === "grid" ? "bg-primary text-white" : "text-muted")}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={clsx("rounded-md px-3 py-1.5 text-sm font-medium", view === "table" ? "bg-primary text-white" : "text-muted")}
            >
              Table
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Filter:</span>
          <button
            type="button"
            onClick={() => setCategoryId(undefined)}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-medium",
              categoryId === undefined ? "bg-primary text-white" : "bg-background text-muted",
            )}
          >
            All categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(categoryId === c.id ? undefined : c.id)}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-medium",
                categoryId === c.id ? "bg-primary text-white" : "bg-background text-muted",
              )}
            >
              {c.name}
            </button>
          ))}
          <span className="mx-2 h-4 w-px bg-black/10" />
          <button
            type="button"
            onClick={() => setAvailability(availability === "available" ? undefined : "available")}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-medium",
              availability === "available" ? "bg-sage text-white" : "bg-background text-muted",
            )}
          >
            Available
          </button>
          <button
            type="button"
            onClick={() => setAvailability(availability === "full" ? undefined : "full")}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-medium",
              availability === "full" ? "bg-coral text-white" : "bg-background text-muted",
            )}
          >
            Fully booked
          </button>
        </div>

        {showRevenue && (
          <p className="num text-sm font-medium text-ink">
            Total revenue (filtered): {formatCentsINR(totalRevenueCents)}
          </p>
        )}
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading assets…</p>
      ) : view === "grid" ? (
        <AssetGrid assets={assets} onEdit={openEdit} onDelete={handleDelete} />
      ) : (
        <AssetTable assets={assets} onEdit={openEdit} onDelete={handleDelete} />
      )}

      {wizardOpen && <AssetWizard asset={editingAsset} onClose={() => setWizardOpen(false)} />}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete asset"
          message={`Delete "${pendingDelete.name}"? This cannot be undone.`}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(undefined)}
        />
      )}
    </>
  );
}
