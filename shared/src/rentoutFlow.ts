/** Handing equipment over and taking it back, line by line (rentout Deliver / Receive tabs). */

export const MOVEMENT_KINDS = ["deliver", "return"] as const;
export type MovementKind = (typeof MOVEMENT_KINDS)[number];

export const RETURN_CONDITIONS = ["good", "damaged", "missing"] as const;
export type ReturnCondition = (typeof RETURN_CONDITIONS)[number];
export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = { good: "Good", damaged: "Damaged", missing: "Missing" };

export interface RentoutMovementDTO {
  id: number;
  lineItemId: number;
  assetName: string;
  kind: MovementKind;
  qty: number;
  serials: string[];
  condition: ReturnCondition | null;
  note: string | null;
  receiptNo: string | null;
  photoUrls: string[];
  at: string;
  byName: string | null;
}

/** One serial number of an asset as seen from a rentout line: free to pick, or held by another order. */
export interface SerialOptionDTO {
  serial: string;
  state: "available" | "selected" | "reserved" | "out" | "overdue";
  rentoutId: string | null;
  backOn: string | null;
}

/** Serial lists are stored comma separated; this is the one place that splits them. */
export function splitSerials(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
