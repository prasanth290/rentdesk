import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import clsx from "clsx";
import { formatCentsINR, formatDDMMYYYY, type AssetDTO } from "@aeoncare/shared";
import { ChipGroup } from "../../components/ChipGroup.js";
import { EmptyState, TableSkeleton } from "../../components/Placeholders.js";
import { Header } from "../../components/layout/Header.js";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { Dropdown, IconButton } from "../../components/Dropdown.js";
import { FloatInput, FloatSelect } from "../../components/form/Float.js";
import { Toggle } from "../../components/form/Toggle.js";
import { downloadCsv } from "../../components/table/RowActions.js";
import { useBranch } from "../../state/branchStore.js";
import { useAssets, useCategories, useDeleteAsset } from "../../hooks/useAssets.js";
import { AssetGrid } from "./AssetGrid.js";
import { AssetTable, priceFor, revenueFor } from "./AssetTable.js";

type ViewMode = "grid" | "table";
const VIEW_KEY = "aeoncare.assetsView";
const rupees = (c: number | undefined) => (c != null ? (c / 100).toFixed(2) : "");

export function AssetsPage() {
  const navigate = useNavigate();
  const { selectedBranchId } = useBranch();
  const [view, setViewState] = useState<ViewMode>(() => (localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "table"));
  const setView = (v: ViewMode) => (setViewState(v), localStorage.setItem(VIEW_KEY, v));
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [availability, setAvailability] = useState<"available" | "full" | undefined>(undefined);
  const [showRevenue, setShowRevenue] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<AssetDTO | undefined>(undefined);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data: categories = [] } = useCategories();
  const { data: assets = [], isLoading } = useAssets({ search: search || undefined, categoryId, branchId: selectedBranchId, availability });
  const deleteAsset = useDeleteAsset();
  const filtered = categoryId !== undefined || availability !== undefined;
  const totalRevenue = assets.reduce((s, a) => s + revenueFor(a), 0);

  function exportCsv() {
    const rows = selected.size ? assets.filter((a) => selected.has(a.id)) : assets;
    downloadCsv("assets.csv", [
      ["Name", "Category", "Brand", "Model", "Calculation method", "Purchase price", "Purchase date", "Day price", "Hour price", "Month price", "Flat rate", "Available", "Total", "Rentals"],
      ...rows.map((a) => [
        a.name,
        a.categoryName ?? "",
        a.brandName ?? "",
        a.model ?? "",
        a.calculationMethods.map((m) => m.method).join(" / "),
        rupees(a.purchasePriceCents ?? undefined),
        a.purchaseDate ? formatDDMMYYYY(a.purchaseDate) : "",
        rupees(priceFor(a, "Day")),
        rupees(priceFor(a, "Hour")),
        rupees(priceFor(a, "Month")),
        rupees(priceFor(a, "Flat")),
        a.availableQuantity,
        a.totalQuantity,
        a.totalRentals ?? 0,
      ]),
    ]);
  }

  return (
    <>
      <Header
        title="Assets"
        subtitle="Equipment catalog, pricing and stock"
        actions={
          <>
            <FloatInput label="Search name or barcode" type="search" className="w-full sm:w-64" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Link to="/assets/new" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">
              <span className="text-base leading-none">+</span> Asset
            </Link>
          </>
        }
      />

      <div className="mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5">
        <ChipGroup
          label="Availability"
          options={[
            { key: "all", label: "All" },
            { key: "available", label: "Available" },
            { key: "full", label: "Fully booked" },
          ]}
          value={availability ?? "all"}
          onChange={(k) => setAvailability(k === "all" ? undefined : k)}
        />
        <Toggle checked={showRevenue} onChange={setShowRevenue}>
          Show total revenue
        </Toggle>
        {showRevenue ? (
          <span className="rounded-lg bg-[#E3F6E8] px-3 py-1.5 text-sm font-semibold text-[#1F8A3A]" title="Estimated: day (or month) price × number of rentals">
            Revenue: <span className="num">{formatCentsINR(totalRevenue)}</span>
          </span>
        ) : null}
        {filtered ? (
          <span className="flex items-center gap-2 text-xs">
            {categoryId !== undefined ? <span className="rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary">{categories.find((c) => c.id === categoryId)?.name}</span> : null}
            <button type="button" onClick={() => (setCategoryId(undefined), setAvailability(undefined))} className="font-semibold text-primary hover:underline">
              Clear
            </button>
          </span>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {selected.size ? (
            <span className="text-xs text-muted">
              {selected.size} selected ·{" "}
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setSelected(new Set())}>
                clear
              </button>
            </span>
          ) : null}
          <IconButton title={selected.size ? `Export ${selected.size} selected to CSV` : "Export to CSV"} tone="green" onClick={exportCsv}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
          </IconButton>
          <IconButton title={view === "table" ? "Grid view" : "Table view"} onClick={() => setView(view === "table" ? "grid" : "table")}>
            {view === "table" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </IconButton>
          <Dropdown
            align="right"
            title="Filters"
            panelClassName="w-64 p-3"
            trigger={() => (
              <IconButton title="Filters">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M4 6h16M7 12h10M10 18h4" />
                </svg>
              </IconButton>
            )}
          >
            <div className="flex flex-col gap-4 pt-2">
              <FloatSelect label="Category" value={categoryId ?? ""} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}>
                <option value="" />
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </FloatSelect>
              <FloatSelect label="Availability" value={availability ?? ""} onChange={(e) => setAvailability((e.target.value || undefined) as typeof availability)}>
                <option value="" />
                <option value="available">Available</option>
                <option value="full">Fully booked</option>
              </FloatSelect>
            </div>
          </Dropdown>
        </div>
      </div>

      {deleteError ? <p className="mx-3 mt-3 rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{deleteError}</p> : null}

      {isLoading ? (
        <TableSkeleton cols={7} label="Loading assets" />
      ) : assets.length === 0 ? (
        search || filtered ? (
          <EmptyState title="No assets match" body="Try a different name or barcode, or clear the filters." onClear={() => (setSearch(""), setCategoryId(undefined), setAvailability(undefined))} />
        ) : (
          <EmptyState title="No assets yet" body="Assets are the items you rent out. Add one, set its price, then add stock at a branch." action={{ label: "+ New asset", to: "/assets/new" }} />
        )
      ) : view === "grid" ? (
        <div className={clsx("mx-3 mt-3")}>
          <AssetGrid assets={assets} onEdit={(a) => navigate(`/assets/${a.id}/edit`)} onDelete={setPendingDelete} />
        </div>
      ) : (
        <AssetTable assets={assets} showRevenue={showRevenue} selected={selected} onSelect={setSelected} onDelete={setPendingDelete} />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete asset"
          message={`Delete "${pendingDelete.name}"? This cannot be undone.`}
          onCancel={() => setPendingDelete(undefined)}
          onConfirm={async () => {
            const target = pendingDelete;
            setPendingDelete(undefined);
            setDeleteError(null);
            try {
              await deleteAsset.mutateAsync(target.id);
            } catch (err) {
              setDeleteError(err instanceof Error ? err.message : "Could not delete the asset.");
            }
          }}
        />
      )}
    </>
  );
}
