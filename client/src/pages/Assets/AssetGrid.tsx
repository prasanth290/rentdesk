import type { AssetDTO } from "@aeoncare/shared";
import { AssetCard } from "./AssetCard.js";

export function AssetGrid({
  assets,
  onEdit,
  onDelete,
}: {
  assets: AssetDTO[];
  onEdit: (asset: AssetDTO) => void;
  onDelete: (asset: AssetDTO) => void;
}) {
  if (assets.length === 0) {
    return <p className="p-8 text-center text-sm text-muted">No assets match the current filters.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {assets.map((asset) => (
        <AssetCard key={asset.id} asset={asset} onEdit={() => onEdit(asset)} onDelete={() => onDelete(asset)} />
      ))}
    </div>
  );
}
