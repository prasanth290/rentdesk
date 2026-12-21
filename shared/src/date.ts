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


// ---------------------------------------------------------------------------
// Time of day on orders: "HH:MM" (24-hour, India time), optional. Rent is counted in calendar days.

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "14:30" → "2:30 pm". */
export function formatTime12(time: string | null | undefined): string {
  if (!time || !TIME_RE.test(time)) return "";
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** "21.12.2026" or "21.12.2026, 10:00 am" when a time is set. */
export function formatDateTime(date: Date | string, time?: string | null): string {
  const t = formatTime12(time);
  return t ? `${formatDDMMYYYY(date)}, ${t}` : formatDDMMYYYY(date);
}

/**
 * The moment an order is due back: the return time on the return day (India time), or the end of that day
 * when no time is set. `day` is the stored date (UTC midnight of the India day).
 */
export function dueBackAt(day: Date | string, time?: string | null): Date {
  const d = typeof day === "string" ? new Date(day) : day;
  const IST_MIN = 330;
  if (time && TIME_RE.test(time)) {
    const [h, m] = time.split(":").map(Number);
    return new Date(d.getTime() + (h * 60 + m - IST_MIN) * 60000);
  }
  return new Date(d.getTime() + (24 * 60 - IST_MIN) * 60000);
}
