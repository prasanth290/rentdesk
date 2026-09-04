import clsx from "clsx";
import { useCalendarStore } from "../../state/calendarStore.js";

export function RentQuotationToggle() {
  const { recordType, setRecordType } = useCalendarStore();

  return (
    <div className="flex gap-1 rounded-lg border border-black/10 bg-surface p-1">
      <button
        type="button"
        onClick={() => setRecordType("rentout")}
        className={clsx("flex-1 rounded-md px-3 py-1.5 text-sm font-medium", recordType === "rentout" ? "bg-primary text-white" : "text-muted")}
      >
        Rent
      </button>
      <button
        type="button"
        onClick={() => setRecordType("quotation")}
        className={clsx(
          "flex-1 rounded-md px-3 py-1.5 text-sm font-medium",
          recordType === "quotation" ? "bg-primary text-white" : "text-muted",
        )}
      >
        Quotation
      </button>
    </div>
  );
}
