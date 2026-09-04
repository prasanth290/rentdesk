import type { RentoutDTO } from "@aeoncare/shared";
import { AssetPickerAndLineItems } from "../../shared/AssetPickerAndLineItems.js";

export function LineItemsTab({ rentout }: { rentout: RentoutDTO }) {
  return (
    <AssetPickerAndLineItems
      rentoutId={rentout.id}
      branchId={rentout.branchId}
      rentFrom={rentout.rentFrom.slice(0, 10)}
      rentTo={rentout.rentTo.slice(0, 10)}
      lineItems={rentout.lineItems}
    />
  );
}
