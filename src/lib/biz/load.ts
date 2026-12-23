import "server-only";
import { envStatus, INTEGRATIONS } from "@/lib/integrations/config";
import { createClient } from "@/lib/supabase/server";
import { parseRules } from "./alerts";
import { canOpen } from "./access";
import { parseCosts, parseGoals } from "./settings";
import type { SeoReport } from "./seo";
import type { Biz, Client, Income, Lead, LogRow, Note, Person, PortalInvoice } from "./types";

const PAGE = 1000;
type Db = Awaited<ReturnType<typeof createClient>>;
type Page = PromiseLike<{ data: unknown[] | null; error: { code?: string } | null }>;

/** Supabase returns at most 1,000 rows per request, so longer lists are read page by page. */
async function all<T>(query: (from: number, to: number) => Page, max = 20_000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if ((data ?? []).length < PAGE) break;
  }
  return out;
}
const tableMissing = (e: unknown) => ["PGRST205", "42P01"].includes((e as { code?: string } | null)?.code ?? "");

/** Everything the screens show, read through the member's own session so row-level security decides what comes back. */
export async function loadBiz(me: Biz["me"]): Promise<Biz> {
  const db: Db = await createClient();
  const env = envStatus(process.env);
  const base: Biz = {
    now: new Date().toISOString(), me, leads: [], clients: [], people: [], income: [], invoices: [], log: [], goals: parseGoals(null), costs: parseCosts(null), rules: parseRules(null), seo: null,
    missingKeys: me.isAdmin ? INTEGRATIONS.flatMap((i) => i.vars).filter((v) => v.required && !env[v.name]).map((v) => v.name) : [], needsSql: false, demo: false,
  };
  const [clients, invoices] = await Promise.all([
    all<Client>((a, b) => db.from("workspace").select("id,company,stage,start_date").order("start_date", { ascending: false }).order("id").range(a, b)),
    me.isAdmin ? all<PortalInvoice>((a, b) => db.from("invoice").select("workspace_id,stage,amount_cents,created_at,paid_at,waived").order("created_at", { ascending: false }).order("workspace_id").order("stage").range(a, b)) : [],
  ]);
  Object.assign(base, { clients, invoices });
  try {
    const [settings, leads, people, income, log] = await Promise.all([
      all<{ key: string; value: unknown }>((a, b) => db.from("biz_setting").select("key,value").order("key").range(a, b)),
      canOpen(me, "leads") || canOpen(me, "analytics") ? all<Lead>((a, b) => db.from("lead").select("*").order("created_at", { ascending: false }).order("id").range(a, b)) : [],
      all<Person>((a, b) => db.rpc("team_members").range(a, b)),
      me.isAdmin ? all<Income>((a, b) => db.from("income").select("id,label,kind,amount_cents,due_on,paid_on").order("due_on", { ascending: false }).order("id").range(a, b)) : [],
      canOpen(me, "activity") ? all<LogRow>((a, b) => db.from("biz_log").select("id,at,actor,entity,entity_id,action,detail").order("id", { ascending: false }).range(a, Math.min(b, 299)), PAGE) : [],
    ]);
    const get = (k: string) => settings.find((s) => s.key === k)?.value;
    return { ...base, leads, people, income, log, goals: parseGoals(get("goals")), costs: parseCosts(get("costs")), rules: parseRules(get("alert_rules")), seo: (get("seo") as SeoReport | undefined) ?? null };
  } catch (e) {
    if (tableMissing(e) || (e as { code?: string }).code === "PGRST202") return { ...base, needsSql: true };
    throw e;
  }
}

export async function loadNotes(leadId: string): Promise<Note[]> {
  const { data, error } = await (await createClient()).from("lead_note").select("id,body,at,author").eq("lead_id", leadId).order("at", { ascending: false }).limit(200);
  if (error) throw error;
  return data as Note[];
}
