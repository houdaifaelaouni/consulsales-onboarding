import { euroToCents } from "./settings";
import { firstSixtyDays, isTier, QIE_FLAGS, REVENUE, SOURCES } from "./pipeline";
import { url } from "./ingest";
import { madridToIso } from "./time";
import { STAGES, type Lead, type Qso, type Stage } from "./types";

export type LeadPatch = Partial<Omit<Lead, "id" | "created_at" | "reached" | "won_at" | "stage_since">>;
export type FormError = "name" | "email" | "contact" | "link" | "amount" | "date" | "lost_reason" | "flags";

/** Turns the lead form into columns. Only the fields that were in the form are changed. */
export function readLeadForm(f: FormData): { ok: true; patch: LeadPatch } | { ok: false; error: FormError } {
  const s = (k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max) || null;
  const pick = <T extends string>(k: string, from: readonly string[]) => { const v = s(k); return v && from.includes(v) ? (v as T) : null; };
  const p: LeadPatch = {};
  const fail = (error: FormError) => ({ ok: false as const, error });

  if (f.has("first_name")) {
    const name = s("first_name", 80);
    if (!name) return fail("name");
    const email = s("email", 160)?.toLowerCase() ?? null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("email");
    const website = url(s("website", 300)), linkedin = url(s("linkedin", 300));
    if ((s("website") && !website) || (s("linkedin") && !linkedin)) return fail("link");
    Object.assign(p, { first_name: name, last_name: s("last_name", 80), email, phone: s("phone", 40), company: s("company", 120), website, linkedin, source: pick("source", Object.keys(SOURCES)) ?? "direct" });
    if (!email && !p.phone && !linkedin) return fail("contact");
  }
  if (f.has("channel")) {
    const value = s("client_value") ? euroToCents(s("client_value")) : null;
    if (s("client_value") && (value === null || value < 0)) return fail("amount");
    Object.assign(p, { channel: s("channel"), revenue_band: pick("revenue_band", Object.keys(REVENUE)), client_value_cents: value, approves_48h: s("approves_48h") === null ? null : s("approves_48h") === "yes" });
  }
  if (f.has("need")) {
    for (const k of ["need", "authority", "timeline", "budget"] as const) p[k] = ["0", "1", "2"].includes(String(f.get(k))) ? (Number(f.get(k)) as 0 | 1 | 2) : null;
    p.override_reason = s("override_reason", 500);
  }
  if (f.has("qso")) {
    const at = s("call_at") ? madridToIso(s("call_at")!) : null;
    if (s("call_at") && !at) return fail("date");
    p.call_at = at;
    p.qso = pick<Qso>("qso", ["pending", "accepted", "qie", "no_show"]) ?? "pending";
    p.qie_flags = p.qso === "qie" ? f.getAll("qie_flags").map(String).filter((x) => x in QIE_FLAGS) : [];
    if (p.qso === "qie" && !p.qie_flags.length) return fail("flags");
  }
  if (f.has("stage")) {
    p.stage = pick<Stage>("stage", STAGES) ?? "s0";
    p.lost_reason = p.stage === "lost" ? s("lost_reason", 300) : null;
    if (p.stage === "lost" && !p.lost_reason) return fail("lost_reason");
    const tier = s("tier"), value = s("value") ? euroToCents(s("value")) : null;
    if (s("value") && (value === null || value < 0)) return fail("amount");
    p.tier = isTier(tier) ? tier : null;
    p.value_cents = value ?? (p.tier ? firstSixtyDays(p.tier) : null);
  }
  if (f.has("next_step")) {
    p.next_step = s("next_step"); p.next_on = s("next_on");
    if (p.next_on && !/^\d{4}-\d{2}-\d{2}$/.test(p.next_on)) return fail("date");
    p.owner_id = /^[0-9a-f-]{36}$/i.test(s("owner_id") ?? "") ? s("owner_id") : null;
  }
  return { ok: true, patch: p };
}
