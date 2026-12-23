import { createClient } from "@/lib/supabase/server";
import { LEAD_COLUMNS, toActivity, toLead } from "./rows";
import type { Activity, Lead } from "./types";

export const LEAD_LIMIT = 1000;

/** Newest leads through the viewer's own session, so row-level security returns nothing to anyone who is not an admin. */
export async function loadLeads(): Promise<Lead[]> {
  const db = await createClient();
  const { data, error } = await db.from("crm_lead").select(LEAD_COLUMNS).order("created_at", { ascending: false }).limit(LEAD_LIMIT);
  if (error) throw new Error("load failed");
  return (data ?? []).map((r) => toLead(r as unknown as Record<string, unknown>));
}

export async function loadLead(id: string): Promise<{ lead: Lead; activity: Activity[] } | null> {
  const db = await createClient();
  const { data, error } = await db.from("crm_lead").select(LEAD_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("load failed");
  if (!data) return null;
  const { data: rows, error: aErr } = await db.from("crm_activity").select("id,actor,kind,body,at").eq("lead_id", id).order("at", { ascending: false }).limit(200);
  if (aErr) throw new Error("load failed");
  const ids = [...new Set((rows ?? []).map((r) => r.actor).filter(Boolean))] as string[];
  const { data: people } = ids.length ? await db.from("app_user").select("id,name,email").in("id", ids) : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id as string, (p.name ?? p.email) as string]));
  return { lead: toLead(data as unknown as Record<string, unknown>), activity: (rows ?? []).map((r) => toActivity(r, names)) };
}
