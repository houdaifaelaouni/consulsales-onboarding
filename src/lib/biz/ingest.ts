import { createHash } from "node:crypto";
import { isTier } from "./pipeline";
import type { Source, Tier } from "./types";

export interface NewLead {
  created_at: string | null; first_name: string; last_name: string | null; email: string; phone: string | null; website: string | null; linkedin: string | null;
  source: Source; campaign: string | null; message: string | null; quiz_score: number | null; revenue_band: string | null; tier: Tier | null; external_key: string; answered_at: string | null;
}
const text = (v: unknown, max: number) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/\u0000/g, "").trim().slice(0, max) : "") || null;
export function url(v: unknown): string | null {
  const s = text(v, 280);
  if (!s) return null;
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); return u.hostname.includes(".") ? u.href.slice(0, 300) : null; } catch { return null; }
}
function revenueBand(v: unknown): string | null {
  const s = String(v ?? "");
  if (/under|<|less/i.test(s)) return "under_10k";
  const n = Number(s.match(/(\d+)\s*k/i)?.[1] ?? NaN);
  return n >= 50 ? "over_50k" : n >= 30 ? "30k_50k" : n >= 10 ? "10k_30k" : null;
}
/** utm tags win; without them the form that was used says where the lead came from. */
export function sourceOf(form: string, page: string | null): { source: Source; campaign: string | null } {
  let q = new URLSearchParams();
  try { q = new URL(page ?? "", "https://x.invalid").searchParams; } catch { /* no page */ }
  const medium = q.get("utm_medium")?.toLowerCase() ?? "", from = q.get("utm_source")?.toLowerCase() ?? "";
  const source: Source = /^(paid|cpc|ppc|ads?)$/.test(medium) || q.has("gclid") ? "ads" : medium === "organic" ? "seo" : from === "outreach" || medium === "dm" ? "outbound" : from === "linkedin" ? "linkedin" : from === "referral" || medium === "referral" ? "referral"
    : form === "tool" ? "tools" : form === "guide" ? "guides" : form === "onboarding" ? "quiz" : "direct";
  return { source, campaign: text(q.get("utm_campaign"), 120) };
}

/** One website form (or one row of the lead Sheet) as a lead. Null without a usable email. */
export function toLead(raw: unknown, opts: { answered?: boolean } = {}): NewLead | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const email = text(b.email, 160)?.toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const form = String(b.type ?? "").toLowerCase();
  const body = text(b.message, 3000);
  const score = form === "onboarding" ? Number(body?.match(/^Score: (\d{1,3})\/100/m)?.[1] ?? NaN) : NaN;
  const quizTier = body?.match(/\bTier: (\w+)/)?.[1], plan = String(b.plan ?? "").split(" ")[0];
  const at = Date.parse(String(b.receivedAt ?? ""));
  const created_at = Number.isNaN(at) ? null : new Date(Math.min(at, Date.now())).toISOString();
  const message = [["Guide", b.guides], ["Tool", b.tool], ["Tool score", b.score], ["Team", b.teamSize], ["Preferred date", b.preferredDate], ["Report", b.report], ["", body]]
    .map(([k, v]) => [k, text(v, 3000)]).filter(([, v]) => v).map(([k, v]) => (k ? `${k}: ${v}` : v)).join("\n").slice(0, 4000) || null;
  return {
    created_at, email, first_name: text(b.firstName, 80) ?? email.split("@")[0].slice(0, 80), last_name: text(b.lastName, 80), phone: text(b.phone, 40),
    website: url(b.website), linkedin: url(b.linkedin), ...sourceOf(form, text(b.page, 300)), message, quiz_score: score >= 0 && score <= 100 ? score : null,
    revenue_band: revenueBand(b.revenue), tier: isTier(quizTier) ? quizTier : isTier(plan) ? plan : null,
    // The same form delivered twice, or delivered and later imported from the Sheet, counts once.
    external_key: createHash("sha256").update([email, form, created_at?.slice(0, 16) ?? "", message ?? ""].join("|")).digest("hex"),
    answered_at: opts.answered ? created_at ?? new Date().toISOString() : null,
  };
}

const COLUMNS: Record<string, string> = {
  received: "receivedAt", "received at": "receivedAt", date: "receivedAt", type: "type", form: "type", "first name": "firstName", name: "firstName", "last name": "lastName", email: "email", "e-mail": "email", phone: "phone",
  website: "website", linkedin: "linkedin", "team size": "teamSize", revenue: "revenue", "monthly revenue": "revenue", plan: "plan", "preferred date": "preferredDate", message: "message", page: "page", tool: "tool", score: "score", report: "report", guides: "guides", guide: "guides",
};
/** A tab of the lead Sheet. The tool and guide tabs have no Type column, so their own columns say which form it was. */
export function fromSheet(rows: Record<string, string>[]): NewLead[] {
  return rows.map((r) => {
    const o: Record<string, string> = {};
    for (const [k, v] of Object.entries(r)) if (COLUMNS[k]) o[COLUMNS[k]] = v.replace(/^'/, "");
    o.type ||= o.guides ? "guide" : o.tool ? "tool" : "";
    return toLead(o, { answered: true });
  }).filter((x): x is NewLead => x !== null);
}
