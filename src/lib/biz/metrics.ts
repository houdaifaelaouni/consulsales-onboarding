import { firstSixtyDays, isOpen, TIER_KEYS } from "./pipeline";
import type { Goals, Costs } from "./settings";
import { addMonths, DAY, dayKey, monthKey } from "./time";
import type { Biz, Lead, Source } from "./types";

export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);
export const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
export const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((n, r) => n + f(r), 0);
const between = (at: string | null, from: number, to: number) => at !== null && Date.parse(at) >= from && Date.parse(at) < to;

export const wasHeld = (l: Lead) => l.qso === "accepted" || l.qso === "qie" || l.reached >= 2;
export const dealValue = (l: Lead) => l.value_cents ?? (l.tier ? firstSixtyDays(l.tier) : 0);

/** Of the leads that arrived, how many got to each step. Counts the furthest point reached, so a lost deal still counts. */
export function funnel(leads: Lead[]) {
  return { leads: leads.length, booked: leads.filter((l) => l.call_at !== null || l.reached >= 1).length, held: leads.filter(wasHeld).length,
    terms: leads.filter((l) => l.reached >= 3).length, won: leads.filter((l) => l.stage === "s4").length };
}
export const arrived = (leads: Lead[], from: number, to: number) => leads.filter((l) => between(l.created_at, from, to));
export const wonBetween = (leads: Lead[], from: number, to: number) => leads.filter((l) => between(l.won_at, from, to));

/** What one month needs to reach the goal, working backwards from the target rates. */
export function needed(g: Goals) {
  const held = Math.ceil(g.clientsPerMonth / (g.won / 100));
  const booked = Math.ceil(held / (g.held / 100));
  return { won: g.clientsPerMonth, held, booked, leads: Math.ceil(booked / (g.booked / 100)) };
}

export function bySource(leads: Lead[]) {
  const map = new Map<Source, Lead[]>();
  for (const l of leads) map.set(l.source, [...(map.get(l.source) ?? []), l]);
  return [...map].map(([source, rows]) => ({ source, ...funnel(rows), value: sum(rows.filter((l) => l.stage === "s4"), dealValue) }))
    .sort((a, b) => b.value - a.value || b.won - a.won || b.leads - a.leads);
}

export function byTier(leads: Lead[]) {
  return TIER_KEYS.map((tier) => {
    const rows = leads.filter((l) => l.tier === tier);
    const won = rows.filter((l) => l.stage === "s4");
    return { tier, leads: rows.length, terms: rows.filter((l) => l.reached >= 3).length, won: won.length, value: sum(won, dealValue) };
  });
}

/** `n` equal buckets that end now, each with the bucket the same distance back in the period before. */
export function buckets(now: number, n: number, days: number, value: (from: number, to: number) => number) {
  const w = days * DAY, span = n * w;
  return Array.from({ length: n }, (_, i) => {
    const to = now - (n - 1 - i) * w + 1;
    return { at: to - w, now: value(to - w, to), before: value(to - w - span, to - span) };
  });
}

/** Call quality over a set of leads whose call time has passed. */
export function calls(leads: Lead[], now: number) {
  const past = leads.filter((l) => l.call_at !== null && Date.parse(l.call_at) < now);
  const audited = past.filter((l) => l.qso !== "pending");
  const held = audited.filter((l) => l.qso !== "no_show");
  const qie = held.filter((l) => l.qso === "qie");
  const wonHeld = held.filter((l) => l.stage === "s4");
  const days = wonHeld.map((l) => (Date.parse(l.won_at!) - Date.parse(l.call_at!)) / DAY).filter((d) => d >= 0);
  return { past: past.length, waiting: past.length - audited.length, audited: audited.length, held: held.length, qie: qie.length, won: wonHeld.length,
    showRate: pct(held.length, audited.length), qieRate: pct(qie.length, held.length), closeRate: pct(wonHeld.length, held.length),
    daysToWin: days.length ? Math.round(sum(days, (d) => d) / days.length) : null };
}

export function tally(values: string[]) {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export interface Payment { id: string; label: string; kind: string; cents: number; due: string; paid: string | null; clientId: string | null; manual: boolean }
/** One money list: the portal's stage invoices and the income typed by hand. Free (waived) stages and unpriced ones are left out. */
export function payments(b: Pick<Biz, "income" | "invoices" | "clients">): Payment[] {
  const names = new Map(b.clients.map((c) => [c.id, c.company]));
  return [
    ...b.income.map((i) => ({ id: i.id, label: i.label, kind: i.kind as string, cents: i.amount_cents, due: i.due_on, paid: i.paid_on, clientId: null, manual: true })),
    ...b.invoices.filter((i) => !i.waived && i.amount_cents).map((i) => ({ id: `${i.workspace_id}-${i.stage}`, label: names.get(i.workspace_id) ?? "Client", kind: `stage ${i.stage}`, cents: i.amount_cents!, due: dayKey(i.created_at), paid: i.paid_at ? dayKey(i.paid_at) : null, clientId: i.workspace_id, manual: false })),
  ].sort((a, c) => c.due.localeCompare(a.due));
}
/** Paid stages with no amount saved would make income look too low, so the screen says how many there are. */
export const unpriced = (b: Pick<Biz, "invoices">) => b.invoices.filter((i) => i.paid_at && !i.waived && i.amount_cents === null).length;

export const fee = (c: Costs, cents: number) => Math.round((cents * c.feePct) / 100) + c.feeFixedCents;
export const fixedMonthly = (c: Costs) => sum(c.fixed, (f) => f.cents);

/** Money in and out per month, by the day it was paid. Costs start in the first month with a client or a payment. */
export function profit(b: Pick<Biz, "income" | "invoices" | "clients" | "costs" | "now">, months: number) {
  const paid = payments(b).filter((p) => p.paid);
  const current = monthKey(b.now);
  const start = [...paid.map((p) => p.paid!.slice(0, 7)), ...b.clients.map((c) => c.start_date.slice(0, 7))].sort()[0] ?? current;
  return Array.from({ length: months }, (_, i) => {
    const key = addMonths(current, i - months + 1);
    const rows = paid.filter((p) => p.paid!.startsWith(key));
    const income = sum(rows, (p) => p.cents), fees = sum(rows, (p) => fee(b.costs, p.cents));
    const clients = b.clients.filter((c) => c.start_date.slice(0, 7) <= key).length;
    const delivery = clients * b.costs.perClientCents, fixed = key >= start ? fixedMonthly(b.costs) : 0;
    return { key, income, fees, clients, delivery, fixed, profit: income - fees - delivery - fixed };
  });
}

export const openValue = (leads: Lead[]) => sum(leads.filter((l) => isOpen(l) && l.reached >= 1), dealValue);
