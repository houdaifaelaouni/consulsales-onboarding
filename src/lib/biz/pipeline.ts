import type { Lead, Qso, Score, Source, Stage, Tier } from "./types";

export const STAGE_INFO: Record<Stage, { code: string; label: string; exit: string }> = {
  s0: { code: "S0", label: "Interest", exit: "Reply within 2 hours. Fill the 4 gate fields and book the call." },
  s1: { code: "S1", label: "Diagnosis", exit: "Minutes 0 to 20. Referral bottleneck confirmed, 48-hour approvals agreed, no QIE flags." },
  s2: { code: "S2", label: "Audit", exit: "Minutes 20 to 32. They agree the system fixes the gap." },
  s3: { code: "S3", label: "Terms", exit: "Minutes 32 to 45. Verbal yes, proposal and payment link sent within 2 hours." },
  s4: { code: "S4", label: "Day 0 locked", exit: "Paid, ICP interview booked within 48 hours." },
  nurture: { code: "N", label: "Nurture", exit: "Fits later. Check again in 90 days." },
  lost: { code: "L", label: "Lost", exit: "" },
};
export const PIPELINE: Stage[] = ["s0", "s1", "s2", "s3", "s4"];
export const isOpen = (l: Pick<Lead, "stage">) => ["s0", "s1", "s2", "s3"].includes(l.stage);

export const TIERS: Record<Tier, { label: string; setup: number; seat: number; conv: number; fits: [number, number] }> = {
  tier_1_growth: { label: "Growth Sprint", setup: 40_000, seat: 5_000, conv: 10_000, fits: [0, 600_000] },
  tier_2_core: { label: "Core Agency", setup: 60_000, seat: 7_500, conv: 15_000, fits: [600_000, 1_500_000] },
  tier_3_enterprise: { label: "Enterprise", setup: 90_000, seat: 10_000, conv: 22_500, fits: [1_500_000, Infinity] },
};
export const TIER_KEYS = Object.keys(TIERS) as Tier[];
export const isTier = (v: unknown): v is Tier => typeof v === "string" && v in TIERS;
/** What a client pays in the first 60 days: setup, two months of seat and 15 conversations (same example as the website). */
export const firstSixtyDays = (t: Tier) => TIERS[t].setup + 2 * TIERS[t].seat + 15 * TIERS[t].conv;
export const tierFor = (clientValueCents: number) => TIER_KEYS.find((k) => clientValueCents < TIERS[k].fits[1])!;

export const SOURCES: Record<Source, string> = {
  ads: "Paid ads", seo: "Google search", linkedin: "LinkedIn posts", tools: "Free tools", guides: "Free guides", quiz: "Fit quiz", referral: "Referral", outbound: "Outreach", direct: "Direct or unknown",
};
export const REVENUE: Record<string, string> = { under_10k: "Under €10K", "10k_30k": "€10K to €30K", "30k_50k": "€30K to €50K", over_50k: "Over €50K" };
export const QSO: Record<Qso, string> = { pending: "Waiting for the audit", accepted: "Accepted", qie: "QIE (should not have been booked)", no_show: "Did not show up" };
export const QIE_FLAGS: Record<string, string> = {
  under_10k: "Under €10K a month, or still testing the offer", low_ticket: "Low-ticket product or service", no_48h: "Cannot approve within 48 hours",
  wants_volume: "Wants high-volume automated sending", restricted: "LinkedIn account restricted", no_icp: "Will not commit to one ideal client",
};

/** Asked in this order: Need, Authority, Timeline, Budget. */
export const BANT = [
  { key: "need", label: "Need", 0: "No real pain", 1: "Feels it, no clear cost", 2: "Depends on referrals and feels the cost" },
  { key: "authority", label: "Authority", 0: "Cannot decide", 1: "Decides with someone else", 2: "Decides alone, approves within 48 hours" },
  { key: "timeline", label: "Timeline", 0: "Someday", 1: "Within 3 months, with a date", 2: "Wants to start now" },
  { key: "budget", label: "Budget", 0: "No budget", 1: "Tight, has to move money", 2: "Client value fits a tier" },
] as const;

export type Verdict = "send" | "fix" | "no" | "incomplete";
export const VERDICTS: Record<Verdict, string> = {
  send: "Send the proposal within 2 hours", fix: "Fix the weak letter first", no: "No proposal", incomplete: "Score all four letters on the call",
};
type BantLead = Pick<Lead, "need" | "authority" | "timeline" | "budget" | "client_value_cents">;

/** Same rules as the SQL function lead_verdict, which is the one that decides. */
export function verdict(l: BantLead, minClientValueCents: number): { verdict: Verdict; total: number | null } {
  const s: Score[] = [l.need, l.authority, l.timeline, l.budget];
  const full = s.every((x) => x !== null);
  const total = full ? s.reduce<number>((n, x) => n + (x ?? 0), 0) : null;
  const v: Verdict = l.need === 0 || l.authority === 0 || (l.client_value_cents !== null && l.client_value_cents < minClientValueCents) ? "no"
    : total === null ? "incomplete" : total <= 4 ? "no" : total <= 6 ? "fix" : "send";
  return { verdict: v, total };
}

export const gateMissing = (l: Lead) => [
  l.revenue_band === null && "monthly revenue", l.channel === null && "how they get clients now",
  l.client_value_cents === null && "what one client is worth", l.approves_48h === null && "48-hour approvals",
].filter((x): x is string => Boolean(x));

export const fullName = (l: Pick<Lead, "first_name" | "last_name">) => [l.first_name, l.last_name].filter(Boolean).join(" ");
