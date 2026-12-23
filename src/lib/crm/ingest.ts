import { createHash } from "node:crypto";
import { isTier, type Source, type Tier } from "./types";

/** One lead as crm_ingest expects it. */
export interface IngestLead {
  firstName: string; lastName: string | null; email: string; phone: string | null; website: string | null; linkedin: string | null;
  revenue: string | null; form: string; lang: string | null; region: string | null; tier: Tier | null; quizScore: number | null;
  source: Source; receivedAt: string | null; externalKey: string; summary: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMS = ["demo", "consultation", "onboarding", "newsletter", "tool", "guide"];

function text(v: unknown, max: number): string | null {
  const s = typeof v === "string" || typeof v === "number" ? String(v).replace(/\u0000/g, "").trim().slice(0, max) : "";
  return s || null;
}
function url(v: unknown): string | null {
  const s = text(v, 300);
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.includes(".") ? u.toString().slice(0, 300) : null;
  } catch { return null; }
}
function date(v: unknown): string | null {
  const s = text(v, 40);
  const ms = s ? Date.parse(s) : NaN;
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** The quiz sends its result inside the message: "Score: 82/100 (hot) | Tier: tier_2_core | ...". */
export function quizFrom(message: string | null): { score: number | null; tier: Tier | null } {
  const score = message?.match(/^Score: (\d{1,3})\/100/m);
  const tier = message?.match(/\bTier: (\w+)/)?.[1];
  const n = score ? Number(score[1]) : null;
  return { score: n !== null && n <= 100 ? n : null, tier: isTier(tier) ? tier : null };
}

/** Turns what /api/lead (or a sheet row with the same names) holds into a lead. Null when there is no usable email. */
export function normalizeLead(raw: unknown, source: "website" | "import"): IngestLead | null {
  if (typeof raw !== "object" || raw === null) return null;
  const b = raw as Record<string, unknown>;
  const email = text(b.email, 160)?.toLowerCase();
  if (!email || !EMAIL.test(email)) return null;
  const form = FORMS.includes(String(b.type)) ? String(b.type) : "demo";
  const message = text(b.message, 3000);
  const quiz = form === "onboarding" ? quizFrom(message) : { score: null, tier: null };
  const plan = String(b.plan ?? "").split(" ")[0];
  const receivedAt = date(b.receivedAt);
  const lines: Array<[string, unknown, number]> = [
    ["Guides", b.guides, 120], ["Tool", b.tool, 40], ["Tool score", b.score, 10], ["Team size", b.teamSize, 40],
    ["Preferred date", b.preferredDate, 20], ["Status", b.status, 40], ["Page", b.page, 200], ["Message", message, 3000], ["Report", b.report, 2000],
  ];
  return {
    firstName: text(b.firstName, 80) ?? email.split("@")[0].slice(0, 80),
    lastName: text(b.lastName, 80), email, phone: text(b.phone, 40), website: url(b.website), linkedin: url(b.linkedin),
    revenue: text(b.revenue, 40), form, lang: text(b.lang, 10), region: text(b.region, 4),
    tier: quiz.tier ?? (isTier(plan) ? plan : null), quizScore: quiz.score, source, receivedAt,
    // Built from the content, so a website delivery and the same row imported from the sheet count once.
    externalKey: createHash("sha256").update([form, email, receivedAt?.slice(0, 19) ?? "", receivedAt ? "" : message ?? ""].join("|")).digest("hex"),
    summary: lines.flatMap(([label, v, max]) => { const s = text(v, max); return s ? [`${label}: ${s}`] : []; }).join("\n"),
  };
}
