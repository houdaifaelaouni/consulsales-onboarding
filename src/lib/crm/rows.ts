import type { Score } from "./bant";
import { isStage, isTier, type Activity, type Lead } from "./types";

export const LEAD_COLUMNS = "id,first_name,last_name,email,phone,company,website,linkedin,revenue,source,form,stage,tier,client_value,quiz_score,bant_need,bant_authority,bant_timeline,bant_budget,bant_override_reason,next_action,next_action_on,won_at,created_at,updated_at";

export type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" ? v : null);
const score = (v: unknown): Score => (v === 0 || v === 1 || v === 2 ? v : null);

export function toLead(r: Row): Lead {
  return {
    id: String(r.id), firstName: str(r.first_name) ?? "", lastName: str(r.last_name), email: str(r.email), phone: str(r.phone), company: str(r.company),
    website: str(r.website), linkedin: str(r.linkedin), revenue: str(r.revenue),
    source: r.source === "website" || r.source === "import" ? r.source : "manual", form: str(r.form),
    stage: isStage(r.stage) ? r.stage : "new", tier: isTier(r.tier) ? r.tier : null, clientValue: num(r.client_value), quizScore: num(r.quiz_score),
    bant: { need: score(r.bant_need), authority: score(r.bant_authority), timeline: score(r.bant_timeline), budget: score(r.bant_budget) },
    overrideReason: str(r.bant_override_reason), nextAction: str(r.next_action), nextActionOn: str(r.next_action_on),
    wonAt: str(r.won_at), createdAt: String(r.created_at), updatedAt: String(r.updated_at),
  };
}

export function toActivity(r: Row, people: Map<string, string>): Activity {
  const kind = r.kind === "form" || r.kind === "stage" ? r.kind : "note";
  return { id: Number(r.id), kind, body: str(r.body) ?? "", at: String(r.at), actor: str(r.actor) ? people.get(String(r.actor)) ?? null : null };
}
