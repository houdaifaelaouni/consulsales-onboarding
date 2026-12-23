import { notFound } from "next/navigation";
import { AdminBoard } from "@/components/admin/admin-board";
import { LeadPage } from "@/components/biz/leads";
import { flat, leadId, SCREENS } from "@/components/biz/screen";
import { Card, Page, Table, Td } from "@/components/biz/ui";
import { IntegrationsBoard } from "@/components/integrations/integrations-board";
import { ADMIN_NOW, SAMPLE_CLIENTS } from "@/lib/admin/sample";
import { sampleBiz, sampleNotes } from "@/lib/biz/sample";
import { tr } from "@/lib/i18n/source";
import { envStatus } from "@/lib/integrations/config";

export const dynamic = "force-dynamic";
const BASE = "/demo/business";

export default async function BizDemo({ params, searchParams }: { params: Promise<{ path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const path = ((await params).path ?? []).join("/"), id = leadId(path), View = SCREENS[path], query = flat(await searchParams);
  if (path === "clients") return <AdminBoard clients={SAMPLE_CLIENTS} now={ADMIN_NOW} />;
  if (path === "integrations") return <IntegrationsBoard status={envStatus({ NEXT_PUBLIC_APP_URL: "https://app.example.com", RESEND_API_KEY: "sample", WHOP_ACCOUNT_ID: "biz_sample" })} appUrl="https://app.example.com" preview />;
  if (path === "agencies") return <Page title={tr("Agencies")} params={query}><Card flush><Table label={tr("Agencies")} min={320} head={[tr("Agency"), tr("Tier")]}>{[["Atlas Growth", "Starter"], ["Ribera Media", "Growth"]].map(([a, x]) => <tr key={a}><Td className="font-medium text-primary">{a}</Td><Td>{x}</Td></tr>)}</Table></Card></Page>;
  const b = sampleBiz(Date.now()), lead = id ? b.leads.find((l) => l.id === id) : undefined;
  if (lead) return <LeadPage b={b} base={BASE} params={query} lead={lead} notes={sampleNotes(b, lead)} log={b.log} />;
  if (!View) notFound();
  return <View b={b} base={BASE} params={query} />;
}
