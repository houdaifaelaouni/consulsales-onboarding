import { CrmBoard } from "@/components/crm/crm-board";
import { Notice } from "@/components/shell/notice";
import { requireAdmin } from "@/lib/auth/require-admin";
import { LEAD_LIMIT, loadLeads } from "@/lib/crm/load";
import { todayInSpain } from "@/lib/crm/logic";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  await requireAdmin();
  let leads;
  try { leads = await loadLeads(); } catch {
    return <Notice icon="error" title={t("dash.error.title")} body={t("dash.error.body")} retryHref="/admin/crm" retryLabel={t("dash.error.retry")} />;
  }
  return <CrmBoard leads={leads} today={todayInSpain()} base="/admin/crm" truncated={leads.length === LEAD_LIMIT} />;
}
