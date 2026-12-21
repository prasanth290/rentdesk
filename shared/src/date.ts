const TIMEZONE = "Asia/Kolkata";

/** Returns today's date at midnight in Asia/Kolkata, as a UTC Date whose Y-M-D match the IST calendar date. */
export function todayInKolkata(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return new Date(`${y}-${m}-${d}T00:00:00.000Z`);
}

export function toDateOnly(date: Date | string): Date {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function isSameDay(a: Date | string, b: Date | string): boolean {
  return toDateOnly(a).getTime() === toDateOnly(b).getTime();
}

export function formatDDMMYYYY(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function diffInDays(a: Date, b: Date): number {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  return Math.round((toDateOnly(a).getTime() - toDateOnly(b).getTime()) / MS_PER_DAY);
}

export function maxDate(a: Date, b: Date): Date {
  return a.getTime() > b.getTime() ? a : b;
}

export function minDate(a: Date, b: Date): Date {
  return a.getTime() < b.getTime() ? a : b;
}

export function rangesOverlap(aFrom: Date, aTo: Date, bFrom: Date, bTo: Date): boolean {
  return toDateOnly(aFrom).getTime() <= toDateOnly(bTo).getTime() && toDateOnly(aTo).getTime() >= toDateOnly(bFrom).getTime();
}

/** Today's calendar date in India as YYYY-MM-DD. */
export function todayISO(): string {
  return todayInKolkata().toISOString().slice(0, 10);
}
