import { calls, payments } from "./metrics";
import { fullName, isOpen } from "./pipeline";
import { DAY, dayKey, shortDate, euro } from "./time";
import type { Biz } from "./types";
import { num } from "./settings";

/** Each rule reads as a sentence with one number you can change. `{n}` is where the number goes. */
export const RULES = [
  { id: "unanswered", sentence: "A new lead has waited more than {n} hours for a first answer", n: 2, max: 168, money: false },
  { id: "audit", sentence: "A call was {n} hours ago and nobody has marked it accepted or QIE", n: 48, max: 336, money: false },
  { id: "overdue_step", sentence: "A next step is {n} or more days late", n: 1, max: 60, money: false },
  { id: "quiet_terms", sentence: "Terms were sent {n} days ago and nothing has moved", n: 5, max: 60, money: false },
  { id: "qie_rate", sentence: "More than {n} percent of the calls in the last 30 days were QIE", n: 15, max: 100, money: false },
  { id: "late_payment", sentence: "A payment is {n} or more days late", n: 3, max: 90, money: true },
] as const;
export type RuleId = (typeof RULES)[number]["id"];
export interface Rule { id: RuleId; on: boolean; n: number }
export interface Hit { key: string; text: string; path: string }

export function parseRules(raw: unknown): Rule[] {
  const saved: unknown[] = Array.isArray(raw) ? raw : [];
  return RULES.map((d) => {
    const s = saved.find((r) => (r as Rule | null)?.id === d.id) as Partial<Rule> | undefined;
    return { id: d.id, on: s?.on !== false, n: Math.round(num(s?.n, 1, d.max, d.n)) };
  });
}

export function hits(rule: Rule, b: Biz): Hit[] {
  const now = Date.parse(b.now), H = 36e5;
  const hoursAgo = (at: string) => (now - Date.parse(at)) / H;
  const of = (rows: Biz["leads"], text: (l: Biz["leads"][number]) => string): Hit[] => rows.map((l) => ({ key: l.id, text: `${fullName(l)}: ${text(l)}`, path: `/leads/${l.id}` }));
  switch (rule.id) {
    case "unanswered": return of(b.leads.filter((l) => l.stage === "s0" && !l.answered_at && hoursAgo(l.created_at) > rule.n), (l) => `arrived ${shortDate(l.created_at)}`);
    case "audit": return of(b.leads.filter((l) => l.call_at && l.qso === "pending" && l.stage !== "lost" && hoursAgo(l.call_at) >= rule.n), (l) => `call on ${shortDate(l.call_at!)}`);
    case "overdue_step": return of(b.leads.filter((l) => l.stage !== "lost" && l.next_on && Date.parse(dayKey(now)) - Date.parse(l.next_on) >= rule.n * DAY), (l) => `${l.next_step ?? "next step"}, due ${shortDate(l.next_on!)}`);
    case "quiet_terms": return of(b.leads.filter((l) => l.stage === "s3" && isOpen(l) && hoursAgo(l.stage_since) >= rule.n * 24), (l) => `terms since ${shortDate(l.stage_since)}`);
    case "qie_rate": {
      const c = calls(b.leads.filter((l) => l.call_at && hoursAgo(l.call_at) <= 720), now);
      return c.qieRate !== null && c.qieRate > rule.n ? [{ key: "qie", text: `${c.qieRate}% (${c.qie} of ${c.held} calls)`, path: "/analytics" }] : [];
    }
    case "late_payment": return b.me.isAdmin ? payments(b).filter((p) => !p.paid && Date.parse(dayKey(now)) - Date.parse(p.due) >= rule.n * DAY)
      .map((p) => ({ key: p.id, text: `${p.label}: ${euro(p.cents)}, due ${shortDate(p.due)}`, path: "/payments?show=late" })) : [];
  }
}
export const firing = (b: Biz) => b.rules.filter((r) => r.on).map((rule) => ({ rule, hits: hits(rule, b) })).filter((x) => x.hits.length > 0);
export const sentence = (r: Rule) => RULES.find((d) => d.id === r.id)!.sentence.replace("{n}", String(r.n));
