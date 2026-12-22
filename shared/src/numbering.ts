/**
 * Order numbers. The original business uses plain numbers (R100001, Q100001); every other business puts its
 * own code in front (ZDR-R100001), so each business has its own series.
 */

/** A business's number code: 2 to 4 letters or digits, starting with a letter. */
export const NUMBER_PREFIX_RE = /^[A-Z][A-Z0-9]{1,3}$/;

/** Is this rentout id a quotation's? (Q100001 or ZDR-Q100001) */
export function isQuotationId(id: string): boolean {
  return /(^|-)Q\d+$/.test(id);
}

/** Suggested code from a business name: initials ("ZZ Demo Rentals" → ZDR), or the first letters of one word. */
export function suggestNumberPrefix(name: string): string {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  let code = words.length >= 2 ? words.slice(0, 3).map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 3);
  code = code.replace(/^[0-9]+/, "");
  if (code.length < 2) code = (code + "RD").slice(0, 2);
  return code;
}
