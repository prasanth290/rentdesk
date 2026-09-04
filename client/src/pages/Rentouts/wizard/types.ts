import type { DurationUnit, RentoutMethod } from "@aeoncare/shared";

export interface DetailsDraft {
  customerId: number | "";
  customerName: string;
  assignedToId: number | "";
  rentoutMethod: RentoutMethod;
  transportDate: string;
  transportType: string;
  bookingDate: string;
  rentFrom: string;
  rentTo: string;
  rentalDurationValue: string;
  rentalDurationUnit: DurationUnit | "";
  referralPerson: string;
  sourceCode: string;
  branchId: number | "";
  billingAddress: string;
  shippingAddress: string;
  rentalPurpose: string;
  notes: string;
  termsTemplate: string;
  orderSource: string;
}

export function emptyDetailsDraft(defaultBranchId?: number): DetailsDraft {
  const today = new Date().toISOString().slice(0, 10);
  return {
    customerId: "",
    customerName: "",
    assignedToId: "",
    rentoutMethod: "day_hour",
    transportDate: "",
    transportType: "",
    bookingDate: today,
    rentFrom: today,
    rentTo: today,
    rentalDurationValue: "",
    rentalDurationUnit: "",
    referralPerson: "",
    sourceCode: "",
    branchId: defaultBranchId ?? "",
    billingAddress: "",
    shippingAddress: "",
    rentalPurpose: "",
    notes: "",
    termsTemplate: "",
    orderSource: "direct",
  };
}
