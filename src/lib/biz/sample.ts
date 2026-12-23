import { AREAS } from "./access";
import { parseRules } from "./alerts";
import { fullName, QIE_FLAGS } from "./pipeline";
import { checkPage, report } from "./seo";
import { DEFAULT_GOALS } from "./settings";
import { DAY, dayKey } from "./time";
import type { Biz, Lead, LogRow, Note, Score, Source, Stage, Tier } from "./types";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Repeatable "random" numbers, so the demo looks the same on every visit. */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = <T,>(r: number, xs: readonly T[]) => xs[Math.min(xs.length - 1, Math.floor(r * xs.length))];

const FIRST = ["Lena", "Marc", "Aisha", "Tom", "Ines", "Pablo", "Sofie", "Karim", "Julia", "Noah", "Carla", "Erik", "Maya", "Luca", "Nora", "Hugo"];
const LAST = ["Weber", "Costa", "Rahmani", "Clarke", "Moreau", "Vidal", "Jansen", "Haddad", "Novak", "Berg", "Rossi", "Lind"];
const FIRMS = ["Northbeam Studio", "Acre Consulting", "Pixel & Pine", "Fieldnote", "Brightway Media", "Tidal Growth", "Oak & Ember", "Signal House", "Lumen Partners", "Quarry Digital"];
const SOURCES: Source[] = ["linkedin", "linkedin", "guides", "guides", "tools", "quiz", "outbound", "outbound", "referral", "ads", "seo"];
const LOST = ["Price", "Chose another agency", "No answer after the call", "Not the right time"];

export const SAMPLE_ME: Biz["me"] = { id: id(1), name: "Demo Founder", email: "founder@agency.example", isAdmin: true, areas: AREAS.map((a) => a.key) };

export function sampleBiz(now: number): Biz {
  const roll = dice(41), iso = (t: number) => new Date(t).toISOString(), day = (n: number) => dayKey(now + n * DAY);
  const leads: Lead[] = Array.from({ length: 84 }, (_, i) => {
    const age = 0.02 + (i / 84) ** 1.35 * 175, created = now - age * DAY, r = roll(), first = pick(roll(), FIRST), last = pick(roll(), LAST), source = pick(roll(), SOURCES);
    const reached = age < 1 ? 0 : r < 0.6 ? 0 : r < 0.68 ? 1 : r < 0.75 ? 2 : r < 0.84 ? 3 : 4;
    const old = age > 28, won = reached === 4 && age > 7;
    const stage: Stage = won ? "s4" : old ? (r < 0.3 ? "nurture" : "lost") : (`s${Math.min(3, reached)}` as Stage);
    const called = reached >= 1 || (r > 0.52 && age > 3), wait = Math.min(age * 0.6, 4), noShow = called && reached === 0 && r < 0.56, qie = called && reached === 0 && !noShow;
    const upcoming = !old && reached === 1, callAt = !called ? null : upcoming ? now + (1 + Math.floor(roll() * 6)) * DAY : created + wait * DAY;
    const tier: Tier | null = reached >= 2 ? pick(roll(), ["tier_1_growth", "tier_2_core", "tier_2_core", "tier_3_enterprise"] as const) : null;
    const worth = tier === "tier_3_enterprise" ? 1_800_000 : tier === "tier_2_core" ? 800_000 : 400_000;
    const score = (hi: boolean): Score => (hi ? 2 : pick(roll(), [1, 2] as const)), scored = reached >= 2, high = reached >= 3;
    const firm = pick(roll(), FIRMS), wonAt = won ? Math.min(created + (wait + 3 + roll() * 6) * DAY, now - DAY) : null;
    const next = stage === "s0" && age > 1 ? "Follow up by phone" : stage === "s2" ? "Send the audit notes" : stage === "s3" ? "Check the proposal was read" : null;
    return {
      id: id(100 + i), created_at: iso(created), first_name: first, last_name: last, email: `${first}.${last}${i}@example.com`.toLowerCase(), phone: roll() > 0.4 ? "+34 600 000 000" : null, company: firm, website: null,
      linkedin: null, source, campaign: ["linkedin", "guides", "ads"].includes(source) ? pick(roll(), ["december-guide", "referral-trap-post", "founder-ads"]) : null, message: i === 0 ? "I run a 6-person agency and all our clients come from referrals. How does this work?" : null,
      quiz_score: source === "quiz" ? 55 + Math.floor(roll() * 40) : null, answered_at: i < 2 ? null : iso(created + 36e5), revenue_band: reached >= 1 ? pick(roll(), ["10k_30k", "30k_50k", "over_50k"]) : null, channel: reached >= 1 ? "Referrals" : null,
      client_value_cents: reached >= 1 ? worth : null, approves_48h: reached >= 1 ? true : null, need: scored ? 2 : null, authority: scored ? score(high) : null, timeline: scored ? score(high) : null, budget: scored ? 1 : null, override_reason: null,
      call_at: callAt === null ? null : iso(Math.round(callAt / 36e5) * 36e5), qso: noShow ? "no_show" : qie ? "qie" : reached >= 2 ? "accepted" : "pending", qie_flags: qie ? [pick(roll(), Object.keys(QIE_FLAGS))] : [], tier, value_cents: null, stage,
      stage_since: iso(wonAt ?? Math.min(now, created + wait * DAY)), reached: won ? 4 : Math.min(3, reached), won_at: wonAt === null ? null : iso(wonAt), lost_reason: stage === "lost" ? pick(roll(), LOST) : null,
      next_step: next, next_on: next ? day(Math.floor(roll() * 7) - 1) : null, owner_id: i < 2 ? null : pick(roll(), [id(1), id(2), id(3)]),
    };
  });
  const wins = leads.filter((l) => l.won_at).slice(0, 7), date = (t: number) => dayKey(t);
  return {
    now: iso(now), me: SAMPLE_ME, leads, clients: wins.map((l, i) => ({ id: id(500 + i), company: l.company!, stage: i < 1 ? "intake" : i < 3 ? "building" : i < 4 ? "review" : "live", start_date: date(Date.parse(l.won_at!)) })),
    people: [{ id: id(1), name: "Demo Founder", email: "founder@agency.example", is_admin: true, job: null, areas: null }, { id: id(2), name: "Berta Sales", email: "berta@agency.example", is_admin: false, job: "bdr", areas: ["leads", "links"] }, { id: id(3), name: "Alex Closer", email: "alex@agency.example", is_admin: false, job: "ae", areas: ["leads", "analytics", "alerts"] }],
    income: wins.flatMap((l, i) => { const t = Date.parse(l.won_at!); return [0, 1, 2].map((m) => ({ id: id(700 + i * 3 + m), label: l.company!, kind: m === 0 ? ("setup" as const) : ("conversations" as const), amount_cents: m === 0 ? 60_000 : 75_000 * (1 + (i % 2)), due_on: date(t + m * 30 * DAY), paid_on: t + m * 30 * DAY < now - 6 * DAY ? date(t + (m * 30 + 1) * DAY) : null })); }).filter((x) => x.due_on <= day(14)).sort((a, b) => b.due_on.localeCompare(a.due_on)),
    invoices: [], log: sampleLog(leads, now), goals: { ...DEFAULT_GOALS, clientsPerMonth: 3 }, rules: parseRules(null), missingKeys: [], needsSql: false, demo: true,
    costs: { feePct: 2.7, feeFixedCents: 28, perClientCents: 12_000, fixed: [{ label: "Tools", cents: 32_000 }, { label: "Sales support", cents: 60_000 }], balanceCents: 640_000, balanceDate: day(-20) },
    seo: report("https://agency.example", iso(now - 2 * DAY), [
      checkPage("/", 200, page("Get clients without referrals", "Book qualified calls on LinkedIn.", "<h1>Hi</h1>")), checkPage("/guides", 200, page("Free guides", "", "<h1>Guides</h1>")),
      checkPage("/about", 200, page("About us", "Who we are and how we work.", "")), checkPage("/old-offer", 404, ""),
    ]),
  };
}
const page = (title: string, description: string, body: string) => `<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="/"><meta property="og:image" content="/a.png">${body}`;
const sampleLog = (leads: Lead[], now: number): LogRow[] => leads.filter((l) => l.reached > 0).slice(0, 25).map((l, i) => ({
  id: 1000 - i, at: new Date(Math.min(now, Date.parse(l.stage_since))).toISOString(), actor: l.owner_id, entity: "lead", entity_id: l.id, action: "update",
  detail: { fields: ["stage", "stage_since"], from: "s0" as const, to: l.stage },
})).sort((a, b) => b.at.localeCompare(a.at));
export const sampleNotes = (b: Biz, l: Lead): Note[] => (l.reached > 0 ? [{ id: "n1", at: l.stage_since, author: id(1), body: `Good talk with ${fullName(l)}. All clients come from referrals, wants a steady pipeline.` }] : []);
