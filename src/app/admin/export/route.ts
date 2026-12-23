import { toCsv } from "@/lib/biz/csv";
import { mayDo } from "@/lib/biz/guard";
import { loadBiz } from "@/lib/biz/load";
import { SOURCES, STAGE_INFO, TIERS } from "@/lib/biz/pipeline";
import { dayKey } from "@/lib/biz/time";

export async function GET() {
  const me = await mayDo("leads");
  if (!me) return new Response("Not allowed", { status: 403 });
  const { leads } = await loadBiz(me);
  const rows = leads.map((l) => [dayKey(l.created_at), l.first_name, l.last_name, l.email, l.phone, l.company, l.website, l.linkedin, SOURCES[l.source], l.campaign, STAGE_INFO[l.stage].label, l.tier && TIERS[l.tier].label, l.value_cents === null ? null : l.value_cents / 100, l.next_step, l.next_on]);
  return new Response(toCsv([["Received", "First name", "Last name", "Email", "Phone", "Company", "Website", "LinkedIn", "Source", "Campaign", "Stage", "Tier", "Value EUR", "Next step", "Due"], ...rows]), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="leads-${dayKey(Date.now())}.csv"`, "cache-control": "no-store" },
  });
}
