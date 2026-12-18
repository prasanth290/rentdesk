import type { AssetDTO } from "@aeoncare/shared";
import { formatDDMMYYYY, formatCentsINR } from "@aeoncare/shared";
import { AvailabilityBadge } from "./AvailabilityBadge.js";
import { TableCard, usePagination } from "../../components/table/TableCard.js";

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
  const pg = usePagination(assets);
  return (
    <TableCard pagination={pg}>
      <table className="w-full min-w-[1400px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs font-semibold text-slate-600">
            {COLUMNS.map((col) => (
              <th key={col} className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">
                {col === "" ? <span className="sr-only">Select</span> : col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pg.pageItems.map((asset) => (
            <tr key={asset.id} className="hover:bg-slate-50">
              <td className="border-b border-line px-3 py-2.5">
                <input type="checkbox" aria-label={`Select ${asset.name}`} />
              </td>
              <td className="border-b border-line px-3 py-2.5">
                {asset.images[0] ? (
                  <img src={asset.images[0].url} alt="" className="h-10 w-10 rounded-md object-cover" />
                ) : (
                  <div className="h-10 w-10 rounded-md bg-background" />
                )}
              </td>
              <td className="max-w-[260px] whitespace-normal border-b border-line px-3 py-2.5 font-medium text-ink">
                {asset.name}
              </td>
              <td className="border-b border-line px-3 py-2.5 text-muted">
                {asset.calculationMethods.map((m) => m.method).join(", ") || "—"}
              </td>
              <td className="num border-b border-line px-3 py-2.5">
                {asset.purchasePriceCents != null ? formatCentsINR(asset.purchasePriceCents) : "—"}
              </td>
              <td className="num border-b border-line px-3 py-2.5">
                {asset.purchaseDate ? formatDDMMYYYY(asset.purchaseDate) : "—"}
              </td>
              <td className="num border-b border-line px-3 py-2.5">
                {priceFor(asset, "Day") != null ? formatCentsINR(priceFor(asset, "Day")!) : "—"}
              </td>
              <td className="num border-b border-line px-3 py-2.5">
                {priceFor(asset, "Hour") != null ? formatCentsINR(priceFor(asset, "Hour")!) : "—"}
              </td>
              <td className="num border-b border-line px-3 py-2.5">
                {priceFor(asset, "Month") != null ? formatCentsINR(priceFor(asset, "Month")!) : "—"}
              </td>
              <td className="num border-b border-line px-3 py-2.5">
                {priceFor(asset, "Flat") != null ? formatCentsINR(priceFor(asset, "Flat")!) : "—"}
              </td>
              <td className="border-b border-line px-3 py-2.5">
                <AvailabilityBadge available={asset.availableQuantity} total={asset.totalQuantity} />
              </td>
              <td className="num border-b border-line px-3 py-2.5">{asset.totalQuantity}</td>
              <td className="border-b border-line px-3 py-2.5 text-muted">{asset.unit ?? "—"}</td>
              <td className="border-b border-line px-3 py-2.5 text-muted">{asset.model ?? "—"}</td>
              <td className="border-b border-line px-3 py-2.5 text-muted">{asset.brandName ?? "—"}</td>
              <td className="border-b border-line px-3 py-2.5 text-muted">{asset.categoryName ?? "—"}</td>
              <td className="num border-b border-line px-3 py-2.5">{asset.hsnCode ?? "—"}</td>
              <td className="num border-b border-line px-3 py-2.5">{asset.totalRentals ?? 0}</td>
              <td className="border-b border-line px-3 py-2.5">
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
    </TableCard>
  );
}
