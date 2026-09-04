export function computePriceWithGst(price: number, gstPercent: number): number {
  return Math.round(price * (1 + gstPercent / 100) * 100) / 100;
}

export function applyDiscount(price: number, discountType: "PERCENT" | "FLAT" | null, discountValue: number | null): number {
  if (!discountType || !discountValue) return price;
  if (discountType === "PERCENT") return Math.max(0, price * (1 - discountValue / 100));
  return Math.max(0, price - discountValue);
}
