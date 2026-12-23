export const STAGES = ["s0", "s1", "s2", "s3", "s4", "nurture", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export type Qso = "pending" | "accepted" | "qie" | "no_show";
export type Source = "ads" | "seo" | "linkedin" | "tools" | "guides" | "quiz" | "referral" | "outbound" | "direct";
export type Tier = "tier_1_growth" | "tier_2_core" | "tier_3_enterprise";
export type Score = 0 | 1 | 2 | null;

/** A row of public.lead, exactly as stored. */
export interface Lead {
  id: string; created_at: string; first_name: string; last_name: string | null; email: string | null; phone: string | null;
  company: string | null; website: string | null; linkedin: string | null; source: Source; campaign: string | null; message: string | null;
  quiz_score: number | null; answered_at: string | null; revenue_band: string | null; channel: string | null; client_value_cents: number | null;
  approves_48h: boolean | null; need: Score; authority: Score; timeline: Score; budget: Score; override_reason: string | null;
  call_at: string | null; qso: Qso; qie_flags: string[]; tier: Tier | null; value_cents: number | null; stage: Stage; stage_since: string;
  reached: number; won_at: string | null; lost_reason: string | null; next_step: string | null; next_on: string | null; owner_id: string | null;
}
export interface Income { id: string; label: string; kind: "setup" | "seat" | "conversations" | "other"; amount_cents: number; due_on: string; paid_on: string | null }
/** A stage invoice from the client portal. */
export interface PortalInvoice { workspace_id: string; stage: number; amount_cents: number | null; created_at: string; paid_at: string | null; waived: boolean }
export interface Client { id: string; company: string; stage: "intake" | "building" | "review" | "live"; start_date: string }
export interface Person { id: string; name: string | null; email: string; is_admin: boolean; job: string | null; areas: string[] | null }
export interface LogRow { id: number; at: string; actor: string | null; entity: string; entity_id: string; action: string; detail: { fields?: string[]; from?: Stage | null; to?: Stage; lead?: string } }
export interface Note { id: string; body: string; at: string; author: string | null }

export interface Biz {
  now: string;
  me: { id: string; name: string; email: string; isAdmin: boolean; areas: import("./access").Area[] };
  leads: Lead[]; clients: Client[]; people: Person[]; income: Income[]; invoices: PortalInvoice[]; log: LogRow[];
  goals: import("./settings").Goals; costs: import("./settings").Costs; rules: import("./alerts").Rule[]; seo: import("./seo").SeoReport | null;
  missingKeys: string[];
  /** The SQL file for this dashboard has not been run in Supabase yet. */
  needsSql: boolean;
  demo: boolean;
}
