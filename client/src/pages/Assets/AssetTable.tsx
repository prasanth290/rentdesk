import type { AssetDTO } from "@aeoncare/shared";
import { formatDDMMYYYY, formatCentsINR } from "@aeoncare/shared";
import { AvailabilityBadge } from "./AvailabilityBadge.js";

function priceFor(asset: AssetDTO, method: string): number | undefined {
  return asset.calculationMethods.find((m) => m.method === method)?.priceWithGstCents;
}

const COLUMNS = [
  "",
  "Image",
  "Name",
  "Calculation method",
  "Purchase price",
  "Purchase date",
  "Day price",
  "Hour price",
  "Month price",
  "Flat rate",
  "Available qty",
  "Total qty",
  "Unit",
  "Model",
  "Brand",
  "Category",
  "HSN Code",
  "Total Rentals",
  "Actions",
];

export function AssetTable({
  assets,
  onEdit,
  onDelete,
}: {
  assets: AssetDTO[];
  onEdit: (asset: AssetDTO) => void;
  onDelete: (asset: AssetDTO) => void;
}) {
  return (
    <div className="overflow-x-auto px-6 pb-6">
      <table className="w-full min-w-[1400px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs font-medium uppercase tracking-wide text-muted">
            {COLUMNS.map((col) => (
              <th key={col} className="whitespace-nowrap border-b border-black/5 bg-background px-3 py-2">
                {col === "" ? <span className="sr-only">Select</span> : col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {assets.map((asset) => (
            <tr key={asset.id} className="hover:bg-background/60">
              <td className="border-b border-black/5 px-3 py-2">
                <input type="checkbox" aria-label={`Select ${asset.name}`} />
              </td>
              <td className="border-b border-black/5 px-3 py-2">
                {asset.images[0] ? (
                  <img src={asset.images[0].url} alt="" className="h-10 w-10 rounded-md object-cover" />
                ) : (
                  <div className="h-10 w-10 rounded-md bg-background" />
                )}
              </td>
              <td className="max-w-[260px] whitespace-normal border-b border-black/5 px-3 py-2 font-medium text-ink">
                {asset.name}
              </td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">
                {asset.calculationMethods.map((m) => m.method).join(", ") || "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">
                {asset.purchasePriceCents != null ? formatCentsINR(asset.purchasePriceCents) : "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">
                {asset.purchaseDate ? formatDDMMYYYY(asset.purchaseDate) : "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">
                {priceFor(asset, "Day") != null ? formatCentsINR(priceFor(asset, "Day")!) : "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">
                {priceFor(asset, "Hour") != null ? formatCentsINR(priceFor(asset, "Hour")!) : "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">
                {priceFor(asset, "Month") != null ? formatCentsINR(priceFor(asset, "Month")!) : "—"}
              </td>
              <td className="num border-b border-black/5 px-3 py-2">
                {priceFor(asset, "Flat") != null ? formatCentsINR(priceFor(asset, "Flat")!) : "—"}
              </td>
              <td className="border-b border-black/5 px-3 py-2">
                <AvailabilityBadge available={asset.availableQuantity} total={asset.totalQuantity} />
              </td>
              <td className="num border-b border-black/5 px-3 py-2">{asset.totalQuantity}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{asset.unit ?? "—"}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{asset.model ?? "—"}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{asset.brandName ?? "—"}</td>
              <td className="border-b border-black/5 px-3 py-2 text-muted">{asset.categoryName ?? "—"}</td>
              <td className="num border-b border-black/5 px-3 py-2">{asset.hsnCode ?? "—"}</td>
              <td className="num border-b border-black/5 px-3 py-2">{asset.totalRentals ?? 0}</td>
              <td className="border-b border-black/5 px-3 py-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(asset)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(asset)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
