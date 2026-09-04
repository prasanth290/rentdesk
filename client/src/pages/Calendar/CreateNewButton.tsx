import { useState } from "react";
import { RentoutWizard } from "../Rentouts/wizard/RentoutWizard.js";
import { QuotationWizard } from "../Quotations/wizard/QuotationWizard.js";

export function CreateNewButton() {
  const [open, setOpen] = useState(false);
  const [wizard, setWizard] = useState<"rentout" | "quotation" | null>(null);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary/90"
      >
        + Create New
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 w-full rounded-lg border border-black/10 bg-surface shadow-lg">
          <button
            type="button"
            className="block w-full px-3 py-2 text-left text-sm text-ink hover:bg-background"
            onClick={() => {
              setWizard("rentout");
              setOpen(false);
            }}
          >
            New Rentout
          </button>
          <button
            type="button"
            className="block w-full px-3 py-2 text-left text-sm text-ink hover:bg-background"
            onClick={() => {
              setWizard("quotation");
              setOpen(false);
            }}
          >
            New Quotation
          </button>
        </div>
      )}

      {wizard === "rentout" && <RentoutWizard type="rentout" onClose={() => setWizard(null)} />}
      {wizard === "quotation" && <QuotationWizard onClose={() => setWizard(null)} />}
    </div>
  );
}
