import Link from "next/link";
import { canOpen } from "@/lib/biz/access";
import { firing, sentence } from "@/lib/biz/alerts";
import { arrived, buckets, byTier, change, dealValue, needed, openValue, sum, wasHeld, wonBetween } from "@/lib/biz/metrics";
import { fullName, isOpen, PIPELINE, SOURCES, STAGE_INFO, TIERS, verdict } from "@/lib/biz/pipeline";
import { DAY, dayKey, euro, monthKey, shortDate } from "@/lib/biz/time";
import type { Biz } from "@/lib/biz/types";
import { tr } from "@/lib/i18n/source";
import { Calendar } from "./calendar";
import { Bars, Progress, Ranked } from "./charts";
import { Card, Empty, Kpis, LinkButton, Page, SqlNotice, StageBadge, Table, Td, VerdictBadge, type Params } from "./ui";

const more = "font-medium text-brand-secondary hover:underline outline-brand focus-visible:outline-2";

export function Home({ b, base, params }: { b: Biz; base: string; params: Params }) {
  const now = Date.parse(b.now), m = 30 * DAY;
  const sales = canOpen(b.me, "leads") || canOpen(b.me, "analytics"), contacts = canOpen(b.me, "leads");
  const recent = arrived(b.leads, now - m, now + 1), before = arrived(b.leads, now - 2 * m, now - m);
  const won = wonBetween(b.leads, now - m, now + 1), wonBefore = wonBetween(b.leads, now - 2 * m, now - m);
  const called = (from: number, to: number) => b.leads.filter((l) => l.call_at && Date.parse(l.call_at) >= from && Date.parse(l.call_at) < to);
  const waiting = b.leads.filter((l) => l.stage === "s0" && !l.answered_at);
  const open = b.leads.filter(isOpen);
  const goal = needed(b.goals), month = monthKey(b.now);
  const inMonth = (at: string | null) => at !== null && monthKey(at) === month;
  const alerts = canOpen(b.me, "alerts") ? firing(b) : [];
  const tiers = byTier(b.leads).filter((t) => t.leads > 0);
  const name = b.me.name.split(" ")[0];

  return (
    <Page title={name ? tr("Hello, {name}", { name }) : tr("Hello")} params={params}
      about={tr("{date}. New leads, calls, money and what is waiting for you.", { date: new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(now) })}
      actions={contacts && !b.needsSql && <><LinkButton href={`${base}/pipeline`}>{tr("Open pipeline")}</LinkButton><LinkButton kind="primary" href={`${base}/leads/new`}>{tr("Add a lead")}</LinkButton></>}>
      {b.needsSql && b.me.isAdmin && <SqlNotice />}
      {b.missingKeys.length > 0 && <p className="rounded-xl px-4 py-3 text-sm text-secondary ring-1 ring-secondary ring-inset">{tr("{n} required keys are not set.", { n: b.missingKeys.length })} <Link href={`${base}/integrations`} className={more}>{tr("Add them in Integrations")}</Link></p>}
      {contacts && waiting.length > 0 && (
        <Link href={`${base}/leads?show=waiting`} className="flex items-center justify-between gap-3 rounded-xl bg-brand-solid px-4 py-3 text-sm text-white outline-brand hover:bg-brand-solid_hover focus-visible:outline-2 focus-visible:outline-offset-2">
          <span><b className="font-semibold">{tr(waiting.length === 1 ? "1 new lead is waiting for an answer." : "{n} new leads are waiting for an answer.", { n: waiting.length })}</b> {tr("Reply within 2 hours.")}</span><span aria-hidden>→</span>
        </Link>
      )}
      {sales && !b.needsSql && (
        <>
          <Kpis items={[
            { label: tr("New leads, 30 days"), value: recent.length, trend: change(recent.length, before.length), href: `${base}/leads` },
            { label: tr("Calls, 30 days"), value: called(now - m, now).length, trend: change(called(now - m, now).length, called(now - 2 * m, now - m).length) },
            { label: tr("Won, 30 days"), value: won.length, hint: won.length ? tr("{v} in their first 60 days", { v: euro(sum(won, dealValue)) }) : tr("No client signed yet"), trend: change(won.length, wonBefore.length) },
            { label: tr("Open pipeline"), value: euro(openValue(b.leads)), hint: tr("{n} open leads", { n: open.length }), href: `${base}/pipeline` },
          ]} />
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title={tr("This month's goal")} about={tr("What {n} new clients a month takes.", { n: goal.won })} footer={b.me.isAdmin && <Link href={`${base}/settings`} className={more}>{tr("Change the goal")}</Link>}>
              <div className="flex flex-col gap-4">
                <Progress label={tr("New leads")} value={b.leads.filter((l) => inMonth(l.created_at)).length} goal={goal.leads} />
                <Progress label={tr("Calls booked")} value={b.leads.filter((l) => inMonth(l.call_at)).length} goal={goal.booked} />
                <Progress label={tr("Calls held")} value={b.leads.filter((l) => inMonth(l.call_at) && wasHeld(l)).length} goal={goal.held} />
                <Progress label={tr("Clients won")} value={b.leads.filter((l) => inMonth(l.won_at)).length} goal={goal.won} />
              </div>
            </Card>
            <Card title={tr("Where open leads are")} footer={<Link href={`${base}/pipeline`} className={more}>{tr("See the pipeline")}</Link>}>
              <Ranked empty={tr("No open leads yet.")} rows={PIPELINE.slice(0, 4).map((s) => ({ label: `${STAGE_INFO[s].code} ${tr(STAGE_INFO[s].label)}`, value: open.filter((l) => l.stage === s).length }))} />
            </Card>
            <Card title={tr("Leads by tier")} footer={<span className="text-tertiary">{tr("Won value counts the first 60 days.")}</span>}>
              <Ranked empty={tr("No lead has a tier yet.")} rows={tiers.map((x) => ({ label: TIERS[x.tier].label, value: x.leads, note: x.won ? tr("{n} won, {v}", { n: x.won, v: euro(x.value) }) : undefined }))} />
            </Card>
          </div>
          <Card title={tr("New leads")} about={tr("Every 3 days, last 30 days against the 30 before.")}>
            <Bars label={tr("New leads")} names={[tr("Last 30 days"), tr("30 days before")]} data={buckets(now, 10, 3, (f, t) => arrived(b.leads, f, t).length).map((x) => ({ label: shortDate(x.at), now: x.now, before: x.before }))} />
          </Card>
        </>
      )}
      {alerts.length > 0 && (
        <Card title={tr("Needs attention")} actions={<LinkButton small href={`${base}/alerts`}>{tr("Change alerts")}</LinkButton>}>
          <ul className="grid gap-5 lg:grid-cols-2">
            {alerts.map(({ rule, hits }) => (
              <li key={rule.id} className="min-w-0"><p className="text-sm font-medium text-primary">{sentence(rule)}</p>
                <ul className="mt-2 divide-y divide-secondary rounded-lg ring-1 ring-secondary ring-inset">{hits.slice(0, 4).map((h) => <li key={h.key}><Link href={`${base}${h.path}`} className="block px-3 py-2 text-sm text-tertiary outline-brand hover:bg-primary_hover hover:text-primary focus-visible:outline-2">{h.text}</Link></li>)}</ul>
                {hits.length > 4 && <p className="mt-1.5 text-xs text-tertiary">{tr("And {n} more.", { n: hits.length - 4 })}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {contacts && !b.needsSql && (
        <Card title={tr("Latest leads")} flush actions={<LinkButton small href={`${base}/leads`}>{tr("See all")}</LinkButton>}>
          {b.leads.length ? (
            <Table label={tr("Latest leads")} head={[tr("Lead"), tr("Source"), tr("Stage"), tr("Next step"), tr("Arrived")]}>
              {b.leads.slice(0, 7).map((l) => { const v = verdict(l, b.goals.minClientValueCents); return (
                <tr key={l.id}><Td><Link href={`${base}/leads/${l.id}`} className="font-semibold text-primary outline-brand hover:underline focus-visible:outline-2">{fullName(l)}</Link><span className="block text-tertiary">{l.company ?? l.email}</span></Td>
                  <Td className="whitespace-nowrap">{tr(SOURCES[l.source])}</Td><Td><span className="flex flex-wrap gap-1.5"><StageBadge stage={l.stage} /><VerdictBadge v={v.verdict} total={v.total} /></span></Td>
                  <Td>{l.next_step ? `${l.next_step}${l.next_on ? `, ${shortDate(`${l.next_on}T12:00:00Z`)}` : ""}` : "–"}</Td><Td className="whitespace-nowrap">{dayKey(l.created_at) === dayKey(b.now) ? tr("Today") : shortDate(l.created_at)}</Td></tr>); })}
            </Table>
          ) : <Empty title={tr("No leads yet")}>{tr("They appear here when someone fills in a form on your website. You can also add one by hand or import your Sheet.")}</Empty>}
        </Card>
      )}
      {contacts && !b.needsSql && <Calendar b={b} base={base} month={params.month} />}
      {canOpen(b.me, "clients") && (
        <Card title={tr("Clients")} flush actions={!b.demo && <LinkButton small href={`${base}/clients`}>{tr("See all")}</LinkButton>}>
          {b.clients.length ? <Table label={tr("Clients")} min={420} head={[tr("Client"), tr("Step"), tr("Started")]}>{b.clients.slice(0, 5).map((c) => <tr key={c.id}><Td className="font-semibold text-primary">{b.demo ? c.company : <Link href={`${base}/clients/${c.id}`} className="outline-brand hover:underline focus-visible:outline-2">{c.company}</Link>}</Td><Td>{tr({ intake: "Intake", building: "Building", review: "Review", live: "Live" }[c.stage])}</Td><Td>{shortDate(`${c.start_date}T12:00:00Z`)}</Td></tr>)}</Table>
            : <Empty title={tr("No clients yet")}>{tr("A client appears here as soon as their first payment arrives.")}</Empty>}
        </Card>
      )}
    </Page>
  );
}
