import type { AssetDTO } from "@aeoncare/shared";
import { formatCentsINR } from "@aeoncare/shared";
import { AvailabilityBadge } from "./AvailabilityBadge.js";

function priceFor(asset: AssetDTO, method: string): number | undefined {
  return asset.calculationMethods.find((m) => m.method === method)?.priceWithGstCents;
}

export function AssetCard({ asset, onEdit, onDelete }: { asset: AssetDTO; onEdit: () => void; onDelete: () => void }) {
  const dayPrice = priceFor(asset, "Day");
  const monthPrice = priceFor(asset, "Month");

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-black/5 bg-surface shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-background">
        {asset.images[0] ? (
          <img src={asset.images[0].url} alt={asset.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">No image</div>
        )}
        <div className="absolute right-2 top-2">
          <AvailabilityBadge available={asset.availableQuantity} total={asset.totalQuantity} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{asset.categoryName ?? "Uncategorized"}</p>
          <h3 className="font-heading text-sm font-semibold leading-snug text-ink">{asset.name}</h3>
        </div>
        <div className="mt-auto flex items-end justify-between pt-2">
          <div className="num text-sm">
            {dayPrice !== undefined && (
              <p className="font-semibold text-ink">
                {formatCentsINR(dayPrice)} <span className="font-body text-xs font-normal text-muted">/ day</span>
              </p>
            )}
            {monthPrice !== undefined && <p className="text-xs text-muted">{formatCentsINR(monthPrice)} / month</p>}
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onEdit}
              className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
