export const DAY = 864e5;
export const TZ = "Europe/Madrid";
const fmt = (o: Intl.DateTimeFormatOptions, locale = "en-GB") => new Intl.DateTimeFormat(locale, { timeZone: TZ, ...o });
const F = { day: fmt({}, "en-CA"), short: fmt({ day: "numeric", month: "short" }), full: fmt({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), time: fmt({ hour: "2-digit", minute: "2-digit" }) };
/** YYYY-MM-DD in Madrid. */
export const dayKey = (at: string | number) => F.day.format(new Date(at));
export const monthKey = (at: string | number) => dayKey(at).slice(0, 7);
export const shortDate = (at: string | number) => F.short.format(new Date(at));
export const dateTime = (at: string | number) => F.full.format(new Date(at));
export const clock = (at: string | number) => F.time.format(new Date(at));
export const monthName = (key: string, long = false) => new Intl.DateTimeFormat("en-GB", { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(`${key}-15T12:00:00Z`));
export function addMonths(key: string, n: number): string {
  const d = new Date(`${key}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
/** A date typed as Madrid wall-clock time ("2026-12-23T16:00") as an instant. Null when invalid. */
export function madridToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const guess = Date.parse(`${local}:00Z`);
  if (Number.isNaN(guess)) return null;
  const wall = (t: number) => Date.parse(`${dayKey(t)}T${clock(t)}:00Z`);
  const first = guess - (wall(guess) - guess);
  return new Date(guess - (wall(first) - first)).toISOString();
}
export const isoToMadrid = (iso: string) => `${dayKey(iso)}T${clock(iso)}`;
export const euro = (cents: number, digits = 0) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: digits, minimumFractionDigits: digits }).format(cents / 100);
