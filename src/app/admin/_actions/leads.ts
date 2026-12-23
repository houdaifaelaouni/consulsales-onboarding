"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { parseCsv } from "@/lib/biz/csv";
import { mayDo } from "@/lib/biz/guard";
import { fromSheet } from "@/lib/biz/ingest";
import { readLeadForm } from "@/lib/biz/lead-form";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
type DbError = { code?: string; message?: string } | null;
const reason = (e: DbError) => (e?.code === "23505" ? "duplicate" : e?.message?.match(/^lead_(gate|bant|qie|tier)$/)?.[1] ?? "failed");

export async function saveLead(id: string | null, f: FormData): Promise<void> {
  const back = id ? `/admin/leads/${id}` : "/admin/leads/new";
  if (id !== null && !UUID.test(id)) redirect("/admin/leads?error=failed");
  if (!(await mayDo("leads"))) redirect("/admin?error=no_access");
  const r = readLeadForm(f);
  if (!r.ok) redirect(`${back}?error=${r.error}`);
  const db = await createClient();
  const { data, error } = id
    ? await db.from("lead").update(r.patch).eq("id", id).select("id").maybeSingle()
    : await db.from("lead").insert({ ...r.patch, answered_at: new Date().toISOString() }).select("id").single();
  if (error || !data) redirect(`${back}?error=${reason(error)}`);
  revalidatePath("/admin", "layout");
  redirect(`/admin/leads/${data.id}?ok=${id ? "saved" : "added"}`);
}

export async function answered(id: string): Promise<void> {
  if (!UUID.test(id) || !(await mayDo("leads"))) redirect("/admin?error=no_access");
  const { error } = await (await createClient()).from("lead").update({ answered_at: new Date().toISOString() }).eq("id", id);
  redirect(`/admin/leads/${id}?${error ? "error=failed" : "ok=answered"}`);
}

export async function addNote(id: string, f: FormData): Promise<void> {
  const body = String(f.get("body") ?? "").trim().slice(0, 2000);
  if (!UUID.test(id) || !(await mayDo("leads"))) redirect("/admin?error=no_access");
  if (!body) redirect(`/admin/leads/${id}`);
  const { error } = await (await createClient()).from("lead_note").insert({ lead_id: id, body });
  redirect(`/admin/leads/${id}?${error ? "error=failed" : "ok=note"}`);
}

export async function deleteLead(id: string): Promise<void> {
  if (!UUID.test(id) || !(await mayDo("admin"))) redirect("/admin?error=no_access");
  const { data, error } = await (await createClient()).from("lead").delete().eq("id", id).select("id");
  if (error || !data?.length) redirect(`/admin/leads/${id}?error=failed`);
  revalidatePath("/admin", "layout");
  redirect("/admin/leads?ok=deleted");
}

/** One tab of the lead Sheet, saved as CSV. Safe to repeat: rows that are already here are skipped. */
export async function importLeads(f: FormData): Promise<void> {
  if (!(await mayDo("leads"))) redirect("/admin?error=no_access");
  const file = f.get("file");
  if (!(file instanceof File) || !file.size || file.size > 2_000_000) redirect("/admin/leads/new?error=file");
  const leads = fromSheet(parseCsv(await file.text()));
  if (!leads.length) redirect("/admin/leads/new?error=file");
  const { data, error } = await createAdminClient().rpc("lead_ingest", { p: leads });
  const r = (data as { created: number; updated: number; skipped: number }[] | null)?.[0];
  if (error || !r) redirect("/admin/leads/new?error=failed");
  revalidatePath("/admin", "layout");
  redirect(`/admin/leads?ok=imported&n=${r.created}-${r.updated}-${r.skipped}`);
}
