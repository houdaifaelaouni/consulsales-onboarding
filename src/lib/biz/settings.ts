export interface Goals {
  clientsPerMonth: number; capacityPerMonth: number; minClientValueCents: number;
  /** Target rates in percent: lead to booked call, booked to held, held to won. */
  booked: number; held: number; won: number; websiteUrl: string;
}
export interface Costs {
  /** Payment fee: percent of the amount plus fixed cents per payment. */
  feePct: number; feeFixedCents: number; perClientCents: number; fixed: { label: string; cents: number }[];
  balanceCents: number | null; balanceDate: string | null;
}
/** Rates come from the S0 to S4 roadmap; the Whop fee from the operations manual. All editable. */
export const DEFAULT_GOALS: Goals = { clientsPerMonth: 1, capacityPerMonth: 5, minClientValueCents: 300_000, booked: 20, held: 80, won: 30, websiteUrl: "https://consulsales.com" };
export const EMPTY_COSTS: Costs = { feePct: 2.7, feeFixedCents: 28, perClientCents: 0, fixed: [], balanceCents: null, balanceDate: null };

const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
export function num(v: unknown, lo: number, hi: number, fallback: number): number {
  const n = v === "" || v == null ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
}
const int = (v: unknown, lo: number, hi: number, f: number) => Math.round(num(v, lo, hi, f));

export function parseGoals(raw: unknown): Goals {
  const r = obj(raw), d = DEFAULT_GOALS;
  let websiteUrl = d.websiteUrl;
  try { const u = new URL(String(r.websiteUrl)); if (u.protocol === "https:") websiteUrl = u.origin; } catch { /* keep the default */ }
  return {
    clientsPerMonth: int(r.clientsPerMonth, 1, 50, d.clientsPerMonth), capacityPerMonth: int(r.capacityPerMonth, 1, 50, d.capacityPerMonth),
    minClientValueCents: int(r.minClientValueCents, 0, 1e9, d.minClientValueCents),
    booked: int(r.booked, 1, 100, d.booked), held: int(r.held, 1, 100, d.held), won: int(r.won, 1, 100, d.won), websiteUrl,
  };
}

export function parseCosts(raw: unknown): Costs {
  const r = obj(raw), d = EMPTY_COSTS;
  return {
    feePct: num(r.feePct, 0, 20, d.feePct), feeFixedCents: int(r.feeFixedCents, 0, 1000, d.feeFixedCents), perClientCents: int(r.perClientCents, 0, 1e8, 0),
    fixed: (Array.isArray(r.fixed) ? r.fixed : []).map(obj).filter((f) => typeof f.label === "string" && f.label.trim())
      .map((f) => ({ label: String(f.label).trim().slice(0, 80), cents: int(f.cents, 0, 1e9, 0) })).slice(0, 20),
    balanceCents: r.balanceCents == null ? null : int(r.balanceCents, -1e11, 1e11, 0),
    balanceDate: typeof r.balanceDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.balanceDate) ? r.balanceDate : null,
  };
}

/** "1.200,50", "1,200.50" or "1200" typed in euros, as cents. Null when it is not an amount. */
export function euroToCents(v: unknown): number | null {
  let s = String(v ?? "").replace(/[€\s]/g, "");
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  const decimals = last >= 0 && s.length - last - 1 <= 2 ? s.slice(last + 1) : "";
  s = (last >= 0 && decimals ? s.slice(0, last) : s).replace(/[.,]/g, "");
  const n = Number(`${s || 0}.${decimals || 0}`);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
