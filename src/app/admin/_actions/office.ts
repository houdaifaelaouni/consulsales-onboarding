"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isArea, JOBS } from "@/lib/biz/access";
import { parseRules, RULES } from "@/lib/biz/alerts";
import { getMember, mayDo } from "@/lib/biz/guard";
import { checkSite } from "@/lib/biz/seo";
import { euroToCents, parseCosts, parseGoals } from "@/lib/biz/settings";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function done(path: string, failed: unknown, ok = "saved"): never {
  if (!failed) revalidatePath("/admin", "layout");
  redirect(`${path}${path.includes("?") ? "&" : "?"}${failed ? "error=failed" : `ok=${ok}`}`);
}
async function put(key: string, value: unknown) {
  return (await (await createClient()).from("biz_setting").upsert({ key, value, updated_at: new Date().toISOString() })).error;
}

export async function saveGoals(f: FormData): Promise<void> {
  if (!(await mayDo("admin"))) redirect("/admin?error=no_access");
  const min = euroToCents(f.get("minClientValue"));
  if (min === null) redirect("/admin/settings?error=amount");
  let site = String(f.get("websiteUrl") ?? "").trim();
  if (site && !/^https?:\/\//i.test(site)) site = `https://${site}`;
  done("/admin/settings", await put("goals", parseGoals({ ...Object.fromEntries(f), websiteUrl: site.replace(/^http:/i, "https:"), minClientValueCents: min })));
}

export async function saveCosts(f: FormData): Promise<void> {
  if (!(await mayDo("admin"))) redirect("/admin?error=no_access");
  const path = "/admin/ceo?view=costs";
  const labels = f.getAll("label").map(String), amounts = f.getAll("amount");
  const fixed = labels.map((label, i) => ({ label, cents: euroToCents(amounts[i]) })).filter((x) => x.label.trim());
  const perClient = euroToCents(f.get("perClient") || 0), feeFixed = euroToCents(f.get("feeFixed") || 0);
  const balance = String(f.get("balance") ?? "").trim() ? euroToCents(f.get("balance")) : undefined;
  if (perClient === null || feeFixed === null || balance === null || fixed.some((x) => x.cents === null)) redirect(`${path}&error=amount`);
  done(path, await put("costs", parseCosts({ feePct: String(f.get("feePct") ?? "").replace(",", "."), feeFixedCents: feeFixed, perClientCents: perClient, fixed, balanceCents: balance ?? null, balanceDate: f.get("balanceDate") })));
}

export async function saveRules(f: FormData): Promise<void> {
  if (!(await mayDo("alerts"))) redirect("/admin?error=no_access");
  // Money alerts are hidden from non-admins, so a rule that is not on the form keeps what it had.
  const { data } = await (await createClient()).from("biz_setting").select("value").eq("key", "alert_rules").maybeSingle();
  const saved = parseRules(data?.value);
  done("/admin/alerts", await put("alert_rules", parseRules(RULES.map((r) => (f.has(`${r.id}_n`) ? { id: r.id, on: f.get(`${r.id}_on`) === "on", n: f.get(`${r.id}_n`) } : saved.find((s) => s.id === r.id))))));
}

export async function addIncome(f: FormData): Promise<void> {
  if (!(await mayDo("admin"))) redirect("/admin?error=no_access");
  const label = String(f.get("label") ?? "").trim().slice(0, 120), cents = euroToCents(f.get("amount")), due = String(f.get("due_on") ?? ""), paid = String(f.get("paid_on") ?? "");
  if (!label) redirect("/admin/payments?error=failed");
  if (!cents || cents <= 0) redirect("/admin/payments?error=amount");
  if (!DATE.test(due) || (paid && !DATE.test(paid))) redirect("/admin/payments?error=date");
  const { error } = await (await createClient()).from("income").insert({ label, kind: f.get("kind"), amount_cents: cents, due_on: due, paid_on: paid || null });
  done("/admin/payments", error, "added");
}
export async function markPaid(id: string): Promise<void> {
  if (!UUID.test(id) || !(await mayDo("admin"))) redirect("/admin?error=no_access");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  done("/admin/payments", (await (await createClient()).from("income").update({ paid_on: today }).eq("id", id).is("paid_on", null)).error, "paid");
}
export async function deleteIncome(id: string): Promise<void> {
  if (!UUID.test(id) || !(await mayDo("admin"))) redirect("/admin?error=no_access");
  done("/admin/payments", (await (await createClient()).from("income").delete().eq("id", id)).error, "deleted");
}

/** Gives an existing account access. A ready-made job sets its own areas; "custom" keeps the ticks. */
export async function saveAccess(userId: string | null, f: FormData): Promise<void> {
  if (!(await mayDo("admin"))) redirect("/admin?error=no_access");
  const me = await getMember(), db = await createClient();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const id = userId ?? (await db.from("app_user").select("id").eq("email", email).maybeSingle()).data?.id;
  if (!id || !UUID.test(id)) redirect("/admin/team?error=no_user");
  if (id === me?.id) redirect("/admin/team?error=self");
  const job = JOBS.find((j) => j.key === f.get("job")) ?? JOBS.at(-1)!;
  const areas = job.key === "custom" ? f.getAll("areas").map(String).filter(isArea) : job.areas;
  done("/admin/team", (await db.from("team_access").upsert({ user_id: id, job: job.key, areas })).error, "access");
}
export async function removeAccess(userId: string): Promise<void> {
  if (!UUID.test(userId) || !(await mayDo("admin"))) redirect("/admin?error=no_access");
  done("/admin/team", (await (await createClient()).from("team_access").delete().eq("user_id", userId)).error, "access");
}

export async function checkWebsite(): Promise<void> {
  if (!(await mayDo("seo"))) redirect("/admin?error=no_access");
  const db = await createClient();
  const { data } = await db.from("biz_setting").select("value").eq("key", "goals").maybeSingle();
  const r = await checkSite(parseGoals(data?.value).websiteUrl);
  if (!r) redirect("/admin/seo?error=no_sitemap");
  done("/admin/seo", await put("seo", r), "checked");
}
