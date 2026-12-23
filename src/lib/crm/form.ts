import { LETTERS, type Bant, type Score } from "./bant";
import { isStage, isTier, type Lead, type Stage } from "./types";

/** What the lead form edits. Everything is text, as typed. */
export interface LeadForm {
  firstName: string; lastName: string; email: string; phone: string; company: string; website: string; linkedin: string; revenue: string;
  stage: Stage; tier: string; clientValue: string; bant: Bant; overrideReason: string; nextAction: string; nextActionOn: string;
}
export type LeadFormError = "name" | "email" | "url" | "value" | "date" | "invalid";

export const EMPTY_FORM: LeadForm = {
  firstName: "", lastName: "", email: "", phone: "", company: "", website: "", linkedin: "", revenue: "", stage: "new", tier: "", clientValue: "",
  bant: { need: null, authority: null, timeline: null, budget: null }, overrideReason: "", nextAction: "", nextActionOn: "",
};

export function toForm(l: Lead): LeadForm {
  return {
    firstName: l.firstName, lastName: l.lastName ?? "", email: l.email ?? "", phone: l.phone ?? "", company: l.company ?? "", website: l.website ?? "",
    linkedin: l.linkedin ?? "", revenue: l.revenue ?? "", stage: l.stage, tier: l.tier ?? "", clientValue: l.clientValue === null ? "" : String(l.clientValue),
    bant: l.bant, overrideReason: l.overrideReason ?? "", nextAction: l.nextAction ?? "", nextActionOn: l.nextActionOn ?? "",
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isScore = (v: unknown): v is Score => v === null || v === 0 || v === 1 || v === 2;

/** Client value as typed ("8,000", "8.000 €") in whole euros. Null when blank, undefined when it is not a number. */
export function parseValue(v: string): number | null | undefined {
  const s = v.replace(/[€\s]/g, "").replace(/[.,](?=\d{3}(\D|$))/g, "");
  if (!s) return null;
  return /^\d{1,8}$/.test(s) && Number(s) <= 10_000_000 ? Number(s) : undefined;
}

/** Checks the form and turns it into the columns to save. A server action is a public endpoint, so the shape is checked too. */
export function toRow(f: LeadForm): { ok: true; row: Record<string, string | number | null> } | { ok: false; reason: LeadFormError } {
  const texts: Array<[keyof LeadForm, number]> = [["firstName", 80], ["lastName", 80], ["email", 160], ["phone", 40], ["company", 160], ["website", 300],
    ["linkedin", 300], ["revenue", 40], ["overrideReason", 500], ["nextAction", 200], ["nextActionOn", 10], ["clientValue", 20], ["tier", 20]];
  if (!f || texts.some(([k, max]) => typeof f[k] !== "string" || (f[k] as string).trim().length > max)) return { ok: false, reason: "invalid" };
  if (!isStage(f.stage) || !f.bant || LETTERS.some((l) => !isScore(f.bant[l])) || (f.tier !== "" && !isTier(f.tier))) return { ok: false, reason: "invalid" };
  const v = (k: keyof LeadForm) => (f[k] as string).trim() || null;
  if (!v("firstName")) return { ok: false, reason: "name" };
  const email = v("email")?.toLowerCase() ?? null;
  if (email && !EMAIL.test(email)) return { ok: false, reason: "email" };
  const link = (k: "website" | "linkedin") => { const s = v(k); return s && !/^https?:\/\//i.test(s) ? `https://${s}` : s; };
  const website = link("website"), linkedin = link("linkedin");
  if ([website, linkedin].some((u) => u !== null && (u.length > 300 || !URL.canParse(u)))) return { ok: false, reason: "url" };
  const value = parseValue(f.clientValue);
  if (value === undefined) return { ok: false, reason: "value" };
  const on = v("nextActionOn");
  if (on && (!/^\d{4}-\d{2}-\d{2}$/.test(on) || Number.isNaN(Date.parse(on)))) return { ok: false, reason: "date" };
  return {
    ok: true,
    row: {
      first_name: v("firstName"), last_name: v("lastName"), email, phone: v("phone"), company: v("company"), website, linkedin, revenue: v("revenue"),
      stage: f.stage, tier: v("tier"), client_value: value, bant_need: f.bant.need, bant_authority: f.bant.authority, bant_timeline: f.bant.timeline,
      bant_budget: f.bant.budget, bant_override_reason: v("overrideReason"), next_action: v("nextAction"), next_action_on: on,
    },
  };
}
