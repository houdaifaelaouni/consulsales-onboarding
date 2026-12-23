import { notFound } from "next/navigation";
import { BackLink } from "@/components/crm/back-link";
import { LeadBadges } from "@/components/crm/lead-badges";
import { LeadEditor } from "@/components/crm/lead-editor";
import { LeadHistory } from "@/components/crm/lead-history";
import { Notice } from "@/components/shell/notice";
import { requireAdmin } from "@/lib/auth/require-admin";
import { toForm } from "@/lib/crm/form";
import { loadLead } from "@/lib/crm/load";
import { fullName } from "@/lib/crm/logic";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let found;
  try { found = await loadLead(id); } catch {
    return <Notice icon="error" title={t("dash.error.title")} body={t("dash.error.body")} retryHref={`/admin/crm/${id}`} retryLabel={t("dash.error.retry")} />;
  }
  if (!found) notFound();
  const { lead, activity } = found;
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 lg:px-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/crm" />
        <h1 className="text-display-sm font-semibold break-words text-primary">{fullName(lead)}</h1>
        <LeadBadges lead={lead} />
      </header>
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Remounted after a save so the form shows what the database kept. */}
        <LeadEditor key={lead.updatedAt} id={lead.id} initial={toForm(lead)} />
        <LeadHistory id={lead.id} activity={activity} />
      </div>
    </main>
  );
}
