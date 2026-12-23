import { AdminBoard } from "@/components/admin/admin-board";
import { Notice } from "@/components/shell/notice";
import { loadAdminClients } from "@/lib/admin/load";
import { requireArea } from "@/lib/biz/guard";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function AdminClients() {
  await requireArea("clients");
  try {
    return <AdminBoard clients={await loadAdminClients()} now={new Date().toISOString()} clientsBase="/admin/clients" />;
  } catch {
    return <Notice icon="error" title={t("dash.error.title")} body={t("dash.error.body")} retryHref="/admin/clients" retryLabel={t("dash.error.retry")} />;
  }
}
