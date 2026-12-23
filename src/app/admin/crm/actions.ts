"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { leadsFromCsv } from "@/lib/crm/csv";
import { toRow, type LeadForm, type LeadFormError } from "@/lib/crm/form";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type SaveReason = LeadFormError | "forbidden" | "locked" | "duplicate" | "failed";
export type SaveResult = { ok: true; id: string } | { ok: false; reason: SaveReason };
const UUID = /^[0-9a-f-]{36}$/i;

/** Adds a lead, or saves changes to one. Row-level security checks the admin again, and the database holds the proposal lock. */
export async function saveLead(id: string | null, form: LeadForm): Promise<SaveResult> {
  if (!(await getViewer())?.isAdmin) return { ok: false, reason: "forbidden" };
  if (id !== null && !UUID.test(id)) return { ok: false, reason: "invalid" };
  const r = toRow(form);
  if (!r.ok) return r;
  const db = await createClient();
  const q = id ? db.from("crm_lead").update(r.row).eq("id", id) : db.from("crm_lead").insert(r.row);
  const { data, error } = await q.select("id").single();
  if (error) return { ok: false, reason: /proposal locked/.test(error.message) ? "locked" : error.code === "23505" ? "duplicate" : "failed" };
  revalidatePath("/admin", "layout");
  return { ok: true, id: data.id as string };
}

export async function addNote(id: string, body: string): Promise<{ ok: boolean }> {
  const viewer = await getViewer();
  const text = typeof body === "string" ? body.trim().slice(0, 6000) : "";
  if (!viewer?.isAdmin || !UUID.test(id) || !text) return { ok: false };
  const { error } = await (await createClient()).from("crm_activity").insert({ lead_id: id, actor: viewer.id, kind: "note", body: text });
  if (!error) revalidatePath(`/admin/crm/${id}`);
  return { ok: !error };
}

/** Erases the person and their history. */
export async function deleteLead(id: string): Promise<{ ok: false }> {
  if (!(await getViewer())?.isAdmin || !UUID.test(id)) return { ok: false };
  const { data, error } = await (await createClient()).from("crm_lead").delete().eq("id", id).select("id");
  if (error || !data?.length) return { ok: false };
  revalidatePath("/admin", "layout");
  // Redirect here, not in the browser: the refresh turns the deleted lead's page into a 404 and unmounts the form first.
  redirect("/admin/crm");
}

export type ImportResult = { ok: true; created: number; updated: number; skipped: number } | { ok: false; reason: "forbidden" | "empty" | "no_email_column" | "too_many" | "failed" };

/** Imports one tab of the website's lead sheet. Safe to repeat: rows already imported are skipped. */
export async function importLeads(csv: string): Promise<ImportResult> {
  if (!(await getViewer())?.isAdmin) return { ok: false, reason: "forbidden" };
  if (typeof csv !== "string") return { ok: false, reason: "empty" };
  const r = leadsFromCsv(csv);
  if (!r.ok) return r;
  try {
    const { data, error } = await createAdminClient().rpc("crm_ingest", { p_leads: r.leads });
    if (error) throw error;
    const n = data[0] as { created: number; updated: number; skipped: number };
    revalidatePath("/admin", "layout");
    return { ok: true, created: n.created, updated: n.updated, skipped: n.skipped + r.noEmail };
  } catch { return { ok: false, reason: "failed" }; }
}
