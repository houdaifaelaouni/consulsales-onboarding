import { OverviewBoard } from "@/components/overview/overview-board";
import { Notice } from "@/components/shell/notice";
import { loadAdminClients } from "@/lib/admin/load";
import { requireAdmin } from "@/lib/auth/require-admin";
import { loadLeads } from "@/lib/crm/load";
import { todayInSpain } from "@/lib/crm/logic";
import { t } from "@/lib/i18n";
import { envStatus, summarize as summarizeKeys } from "@/lib/integrations/config";
import { summarize, todayList } from "@/lib/overview/logic";
import { loadLatestScore } from "@/lib/seo/load";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  await requireAdmin();
  let data;
  try {
    data = await Promise.all([loadLeads(), loadAdminClients(), loadLatestScore()]);
  } catch {
    return <Notice icon="error" title={t("dash.error.title")} body={t("dash.error.body")} retryHref="/admin" retryLabel={t("dash.error.retry")} />;
  }
  const [leads, clients, seo] = data;
  const now = new Date();
  return <OverviewBoard numbers={summarize(leads, clients, now)} todo={todayList(leads, todayInSpain(now))} seoScore={seo} keysMissing={summarizeKeys(envStatus(process.env)).requiredMissing} base="/admin" />;
}
