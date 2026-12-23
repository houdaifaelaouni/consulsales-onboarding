import { MIN_CLIENT_VALUE } from "./bant";
import type { Lead, Priority, Stage, Tier } from "./types";

/** Quiz score bands, the same as the website quiz: 75+ hot, 50 to 74 warm, under 50 nurture. */
export function priorityOf(score: number | null): Priority | null {
  if (score === null) return null;
  return score >= 75 ? "hot" : score >= 50 ? "warm" : "nurture";
}

/** Tier that fits an average client value (EUR). Null under the minimum. */
export function tierForValue(value: number | null): Tier | null {
  if (value === null || value < MIN_CLIENT_VALUE) return null;
  return value < 6000 ? "tier_1_growth" : value < 15000 ? "tier_2_core" : "tier_3_enterprise";
}

export function fullName(l: Pick<Lead, "firstName" | "lastName">): string {
  return [l.firstName, l.lastName].filter(Boolean).join(" ");
}

export function filterLeads(leads: Lead[], q: { text: string; source: string }): Lead[] {
  const needle = q.text.trim().toLowerCase();
  return leads.filter((l) =>
    (q.source === "all" || l.source === q.source)
    && (!needle || [fullName(l), l.email, l.company, l.phone].some((v) => v?.toLowerCase().includes(needle))));
}

const OPEN: Stage[] = ["new", "contacted", "call_booked", "call_held", "proposal"];
export const isOpen = (l: Lead) => OPEN.includes(l.stage);
/** `today` is YYYY-MM-DD. */
export const isDue = (l: Lead, today: string) => l.stage !== "won" && l.stage !== "lost" && l.nextActionOn !== null && l.nextActionOn <= today;

/** Hottest first, then newest. */
export function sortLeads(leads: Lead[]): Lead[] {
  return [...leads].sort((a, b) => (b.quizScore ?? -1) - (a.quizScore ?? -1) || b.createdAt.localeCompare(a.createdAt));
}

export function groupLeads(leads: Lead[]): Record<Stage, Lead[]> {
  const g: Record<Stage, Lead[]> = { new: [], contacted: [], call_booked: [], call_held: [], proposal: [], won: [], nurture: [], lost: [] };
  for (const l of sortLeads(leads)) g[l.stage].push(l);
  return g;
}

/** The founder's date, whatever time zone the server runs in. */
export function todayInSpain(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);
}
