import type { DurationUnit, RentoutMethod } from "@aeoncare/shared";

export interface DetailsDraft {
  customerId: number | "";
  customerName: string;
  assignedToId: number | "";
  rentoutMethod: RentoutMethod;
  transportDate: string;
  /** "HH:MM" or "" (no time). */
  transportTime: string;
  transportType: string;
  bookingDate: string;
  rentFrom: string;
  rentTo: string;
  rentFromTime: string;
  rentToTime: string;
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
    transportTime: "",
    transportType: "",
    bookingDate: today,
    rentFrom: today,
    rentTo: today,
    rentFromTime: "",
    rentToTime: "",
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
