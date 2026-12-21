import { useState } from "react";
import type { RentoutDTO } from "@aeoncare/shared";
import { RentoutDetailsForm } from "../../shared/RentoutDetailsForm.js";
import { useUpdateRentout } from "../../../hooks/useRentouts.js";
import type { DetailsDraft } from "../wizard/types.js";

function draftFromRentout(r: RentoutDTO): DetailsDraft {
  return {
    customerId: r.customerId,
    customerName: r.customerName,
    assignedToId: r.assignedToId ?? "",
    rentoutMethod: r.rentoutMethod,
    transportDate: r.transportDate ? r.transportDate.slice(0, 10) : "",
    transportTime: r.transportTime ?? "",
    rentFromTime: r.rentFromTime ?? "",
    rentToTime: r.rentToTime ?? "",
    transportType: r.transportType ?? "",
    bookingDate: r.bookingDate.slice(0, 10),
    rentFrom: r.rentFrom.slice(0, 10),
    rentTo: r.rentTo.slice(0, 10),
    rentalDurationValue: r.rentalDurationValue?.toString() ?? "",
    rentalDurationUnit: r.rentalDurationUnit ?? "",
    referralPerson: r.referralPerson ?? "",
    sourceCode: r.sourceCode ?? "",
    branchId: r.branchId,
    billingAddress: r.billingAddress ?? "",
    shippingAddress: r.shippingAddress ?? "",
    rentalPurpose: r.rentalPurpose ?? "",
    notes: r.notes ?? "",
    termsTemplate: r.termsTemplate ?? "",
    orderSource: r.orderSource ?? "",
  };
}

export function DetailsTab({ rentout }: { rentout: RentoutDTO }) {
  const [draft, setDraft] = useState<DetailsDraft>(() => draftFromRentout(rentout));
  const [saved, setSaved] = useState(false);
  const updateRentout = useUpdateRentout(rentout.id);

  function patch(p: Partial<DetailsDraft>) {
    setDraft((d) => ({ ...d, ...p }));
    setSaved(false);
  }

  async function save() {
    await updateRentout.mutateAsync({
      customerId: draft.customerId === "" ? undefined : draft.customerId,
      assignedToId: draft.assignedToId === "" ? null : draft.assignedToId,
      rentoutMethod: draft.rentoutMethod,
      transportDate: draft.transportDate || null,
      transportTime: draft.transportDate ? draft.transportTime || null : null,
      rentFromTime: draft.rentFromTime || null,
      rentToTime: draft.rentToTime || null,
      transportType: draft.transportType || null,
      bookingDate: draft.bookingDate,
      rentFrom: draft.rentFrom,
      rentTo: draft.rentTo,
      rentalDurationValue: draft.rentalDurationValue ? Number(draft.rentalDurationValue) : null,
      rentalDurationUnit: draft.rentalDurationUnit || null,
      referralPerson: draft.referralPerson || null,
      sourceCode: draft.sourceCode || null,
      branchId: draft.branchId === "" ? undefined : draft.branchId,
      billingAddress: draft.billingAddress || null,
      shippingAddress: draft.shippingAddress || null,
      rentalPurpose: draft.rentalPurpose || null,
      notes: draft.notes || null,
      termsTemplate: draft.termsTemplate || null,
      orderSource: draft.orderSource || null,
    });
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 pt-5">
      <RentoutDetailsForm draft={draft} patch={patch} showTransportFields={rentout.type === "rentout"} />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={updateRentout.isPending}
          onClick={save}
          className="self-start rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          Save changes
        </button>
        {saved && <span className="text-sm text-sage">Saved.</span>}
      </div>
    </div>
  );
}
