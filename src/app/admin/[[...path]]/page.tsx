import { notFound } from "next/navigation";
import { LeadPage } from "@/components/biz/leads";
import { flat, leadId, SCREENS } from "@/components/biz/screen";
import { Page, SqlNotice } from "@/components/biz/ui";
import { Notice } from "@/components/shell/notice";
import { areaFor } from "@/lib/biz/access";
import { requireArea } from "@/lib/biz/guard";
import { loadBiz, loadNotes } from "@/lib/biz/load";
import { t } from "@/lib/i18n";
import { tr } from "@/lib/i18n/source";

export const dynamic = "force-dynamic";
const BASE = "/admin";

/** Every dashboard screen except clients, agencies and integrations, which have their own pages. Access is checked before anything loads. */
export default async function DashboardScreen({ params, searchParams }: { params: Promise<{ path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const path = ((await params).path ?? []).join("/"), id = leadId(path), View = SCREENS[path];
  if (!View && !id) notFound();
  const me = await requireArea(areaFor(`/${path}`));
  const query = flat(await searchParams);
  let data;
  try {
    const [b, notes] = await Promise.all([loadBiz(me), id ? loadNotes(id).catch(() => []) : []]);
    data = { b, notes };
  } catch {
    return <Notice icon="error" title={t("dash.error.title")} body={t("dash.error.body")} retryHref={`${BASE}/${path}`} retryLabel={t("dash.error.retry")} />;
  }
  const { b, notes } = data;
  if (b.needsSql && path !== "") return <Page title={tr("Almost ready")} params={query}>{me.isAdmin ? <SqlNotice /> : <p className="text-sm text-tertiary">{tr("The admin still has to finish the setup of this page.")}</p>}</Page>;
  if (id) {
    const lead = b.leads.find((l) => l.id === id);
    if (!lead) notFound();
    return <LeadPage b={b} base={BASE} params={query} lead={lead} notes={notes} log={b.log} />;
  }
  return <View b={b} base={BASE} params={query} />;
}
