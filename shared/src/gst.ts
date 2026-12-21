// ---------------------------------------------------------------------------
// GST helpers for RentDesk's own subscription invoices (Phase 8).

/** GST state codes (the first two digits of a GSTIN). */
export const GST_STATES: { code: string; name: string }[] = [
  { code: "01", name: "Jammu and Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
  { code: "97", name: "Other Territory" },
];

export const stateName = (code: string | null | undefined) => GST_STATES.find((s) => s.code === code)?.name ?? null;

/** Full-format GSTIN check (state code, PAN, entity number, Z, checksum character). */
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** The state code of a GSTIN, when it looks valid and the code is a real state. */
export function gstinState(gstin: string | null | undefined): string | null {
  const g = gstin?.trim().toUpperCase();
  if (!g || !GSTIN_RE.test(g)) return null;
  return stateName(g.slice(0, 2)) ? g.slice(0, 2) : null;
}

export const GST_RATE = 18;

/**
 * Split a GST-inclusive amount (in paise) into taxable value and tax.
 * Same state → CGST + SGST (half each); different state → IGST.
 */
export function splitInclusive(totalPaise: number, intraState: boolean, ratePct = GST_RATE) {
  const taxablePaise = Math.round((totalPaise * 100) / (100 + ratePct));
  const tax = totalPaise - taxablePaise;
  if (!intraState) return { taxablePaise, cgstPaise: 0, sgstPaise: 0, igstPaise: tax };
  const cgstPaise = Math.floor(tax / 2);
  return { taxablePaise, cgstPaise, sgstPaise: tax - cgstPaise, igstPaise: 0 };
}

/** Indian financial year label for a date, e.g. 2026-12-21 → "26-27" (April to March, IST). */
export function financialYear(d: Date): string {
  const ist = new Date(d.getTime() + 5.5 * 3600e3);
  const y = ist.getUTCFullYear();
  const start = ist.getUTCMonth() >= 3 ? y : y - 1;
  return `${String(start % 100).padStart(2, "0")}-${String((start + 1) % 100).padStart(2, "0")}`;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`;
  return [h ? `${ONES[h]} Hundred` : "", rest].filter(Boolean).join(" ");
}

/** Whole number in words, Indian style (lakh, crore). */
function inWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  const lakh = Math.floor((n % 1e7) / 1e5);
  const thousand = Math.floor((n % 1e5) / 1e3);
  const rest = n % 1e3;
  if (crore) parts.push(`${inWords(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** e.g. 249900 → "Rupees Two Thousand Four Hundred Ninety Nine Only". */
export function rupeesInWords(paise: number): string {
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${inWords(r)}${p ? ` and ${inWords(p)} Paise` : ""} Only`;
}

/** Who issues RentDesk's invoices. Set by the product admin; copied onto each invoice when it is issued. */
export interface InvoiceSellerDTO {
  legalName: string;
  address: string;
  /** Empty when not registered under GST: invoices then carry no GST split. */
  gstin: string;
  /** GST state code of the seller, e.g. "33". */
  stateCode: string;
  email: string;
  /** SAC code for the service. */
  sac: string;
  /** Invoice number prefix, e.g. "RD" → RD/26-27/0001. */
  prefix: string;
}

export interface SubscriptionInvoiceDTO {
  id: number;
  number: string;
  issuedAt: string;
  organizationId: number;
  description: string;
  periodStart: string | null;
  periodEnd: string | null;
  sac: string;
  /** 18 for a GST invoice, 0 when the seller isn't registered. */
  gstRate: number;
  totalPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  /** e.g. "33-Tamil Nadu" */
  placeOfSupply: string;
  paymentId: string;
  buyer: { name: string; address: string | null; gstin: string | null; email: string | null };
  seller: InvoiceSellerDTO;
}

export type SubscriptionInvoiceSummaryDTO = Pick<SubscriptionInvoiceDTO, "id" | "number" | "issuedAt" | "description" | "totalPaise" | "periodStart" | "periodEnd"> & {
  organizationId: number;
  buyerName: string;
  buyerGstin: string | null;
  placeOfSupply: string;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
};
