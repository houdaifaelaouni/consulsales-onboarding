import Link from "next/link";
import { arrived, bySource, byTier, calls, change, dealValue, fixedMonthly, funnel, needed, openValue, payments, pct, profit, sum, tally, unpriced, wonBetween } from "@/lib/biz/metrics";
import { isOpen, PIPELINE, QIE_FLAGS, SOURCES, STAGE_INFO, TIERS, firstSixtyDays } from "@/lib/biz/pipeline";
import { DAY, dayKey, euro, monthKey, monthName, shortDate } from "@/lib/biz/time";
import type { Biz } from "@/lib/biz/types";
import { tr } from "@/lib/i18n/source";
import { actionsFor } from "./actions";
import { Bars, Progress, Ranked } from "./charts";
import { Card, Empty, Field, Kpis, LinkTabs, Page, Submit, Table, Td, type Params } from "./ui";

const VIEWS = { finance: "Finance", growth: "Growth", quality: "Sales quality", offer: "Offer", costs: "Costs", dictionary: "Dictionary" } as const;
const rate = (n: number | null) => (n === null ? "–" : `${n}%`);

export function Ceo({ b, base, params }: { b: Biz; base: string; params: Params }) {
  const view = params.view && params.view in VIEWS ? (params.view as keyof typeof VIEWS) : "finance";
  const View = { finance: Finance, growth: Growth, quality: Quality, offer: Offer, costs: CostsView, dictionary: Dictionary }[view];
  return (
    <Page title={tr("CEO board")} params={params} about={tr("The numbers behind the business. Only admins can open this page.")}>
      <LinkTabs label={tr("CEO board sections")} tabs={(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => ({ href: `${base}/ceo?view=${k}`, label: tr(VIEWS[k]), on: k === view }))} />
      <View b={b} base={base} />
    </Page>
  );
}
type V = { b: Biz; base: string };

function Finance({ b, base }: V) {
  const months = profit(b, 6), now = months[5], last = months[4], c = b.costs;
  const open = payments(b).filter((p) => !p.paid), late = open.filter((p) => p.due < dayKey(b.now));
  const since = c.balanceDate ? payments(b).filter((p) => p.paid && p.paid > c.balanceDate!) : [];
  const burn = fixedMonthly(c) + now.clients * c.perClientCents;
  const cash = c.balanceCents === null ? null : c.balanceCents + sum(since, (p) => p.cents);
  const missing = unpriced(b), noCosts = !c.fixed.length && !c.perClientCents;
  return (
    <>
      <Kpis items={[
        { label: tr("Money in this month"), value: euro(now.income), trend: change(now.income, last.income), hint: tr("{v} last month", { v: euro(last.income) }) },
        { label: tr("Profit this month"), value: euro(now.profit), hint: noCosts ? tr("Add your costs to make this real") : tr("After fees, delivery and fixed costs") },
        { label: tr("Waiting to be paid"), value: euro(sum(open, (p) => p.cents)), hint: late.length ? tr("{v} is late", { v: euro(sum(late, (p) => p.cents)) }) : tr("Nothing is late"), href: `${base}/payments` },
        { label: tr("Months of cash"), value: cash === null || burn === 0 ? "–" : (Math.max(0, cash) / burn).toFixed(1), hint: cash === null ? tr("Add your bank balance in Costs") : tr("Balance plus payments since, against monthly costs") },
      ]} />
      {missing > 0 && <p className="text-sm text-tertiary">{tr("{n} paid stages have no amount saved in the portal, so income is a little higher than shown.", { n: missing })}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={tr("Money in per month")}><Bars label={tr("Money in")} data={months.map((m) => ({ label: monthName(m.key), now: m.income }))} format={(n) => euro(n)} /></Card>
        <Card title={tr("Profit per month")} about={tr("Red is a month that lost money.")}><Bars label={tr("Profit")} data={months.map((m) => ({ label: monthName(m.key), now: m.profit }))} format={(n) => euro(n)} /></Card>
      </div>
      <Card title={tr("Month by month")} flush>
        <Table label={tr("Month by month")} head={[tr("Month"), tr("Money in"), tr("Payment fees"), tr("Delivery"), tr("Fixed costs"), tr("Profit"), tr("Clients")]}>
          {[...months].reverse().map((m) => <tr key={m.key}><Td className="font-medium text-primary">{monthName(m.key, true)}</Td>{[m.income, m.fees, m.delivery, m.fixed].map((v, i) => <Td key={i} className="tabular-nums">{euro(v)}</Td>)}<Td className={m.profit < 0 ? "font-semibold text-error-primary tabular-nums" : "font-semibold text-primary tabular-nums"}>{euro(m.profit)}</Td><Td>{m.clients}</Td></tr>)}
        </Table>
      </Card>
    </>
  );
}

function Growth({ b }: V) {
  const now = Date.parse(b.now), q = 90 * DAY, month = monthKey(b.now);
  const n = needed(b.goals), recent = arrived(b.leads, now - q, now + 1), f = funnel(recent);
  const won = wonBetween(b.leads, now - q, now + 1), wonMonth = b.leads.filter((l) => l.won_at && monthKey(l.won_at) === month).length;
  const best = bySource(recent)[0];
  return (
    <>
      <Kpis items={[
        { label: tr("Leads, 90 days"), value: f.leads, trend: change(f.leads, arrived(b.leads, now - 2 * q, now - q).length) },
        { label: tr("Clients won, 90 days"), value: won.length, trend: change(won.length, wonBetween(b.leads, now - 2 * q, now - q).length) },
        { label: tr("Value won, 90 days"), value: euro(sum(won, dealValue)), hint: tr("First 60 days of each client") },
        { label: tr("Best source"), value: best ? tr(SOURCES[best.source]) : "–", hint: best ? tr("{n} leads, {w} won", { n: best.leads, w: best.won }) : undefined },
      ]} />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title={tr("New leads per week")} about={tr("Last 12 weeks.")}><Bars label={tr("New leads")} data={Array.from({ length: 12 }, (_, i) => { const to = now - (11 - i) * 7 * DAY + 1; return { label: shortDate(to - 7 * DAY), now: arrived(b.leads, to - 7 * DAY, to).length }; })} /></Card>
        <Card title={tr("Clients this month")} about={tr("The team can start {n} new clients a month.", { n: b.goals.capacityPerMonth })}>
          <div className="flex flex-col gap-5"><Progress label={tr("Against the goal")} value={wonMonth} goal={n.won} /><Progress label={tr("Against capacity")} value={wonMonth} goal={b.goals.capacityPerMonth} note={wonMonth >= b.goals.capacityPerMonth ? tr("Full. Start the next client next month.") : undefined} />
            <p className="text-sm text-tertiary">{tr("To win {w} a month you need about {l} leads, {b} booked calls and {h} held calls.", { w: n.won, l: n.leads, b: n.booked, h: n.held })}</p></div>
        </Card>
      </div>
      <Card title={tr("Where clients come from")} about={tr("Leads from the last 90 days.")} flush><SourceTable b={b} rows={bySource(recent)} /></Card>
    </>
  );
}

function SourceTable({ rows }: { b: Biz; rows: ReturnType<typeof bySource> }) {
  if (!rows.length) return <Empty title={tr("No leads in this period")} />;
  return <Table label={tr("Sources")} head={[tr("Source"), tr("Leads"), tr("Booked"), tr("Held"), tr("Won"), tr("Lead to client"), tr("Value won")]}>{rows.map((r) => <tr key={r.source}><Td className="font-medium text-primary">{tr(SOURCES[r.source])}</Td>{[r.leads, r.booked, r.held, r.won, rate(pct(r.won, r.leads)), euro(r.value)].map((v, i) => <Td key={i} className="tabular-nums">{v}</Td>)}</tr>)}</Table>;
}

function Quality({ b, base }: V) {
  const now = Date.parse(b.now), c = calls(b.leads.filter((l) => l.call_at && Date.parse(l.call_at) >= now - 90 * DAY), now);
  const flags = tally(b.leads.filter((l) => l.qso === "qie").flatMap((l) => l.qie_flags.map((f) => QIE_FLAGS[f] ?? f))), lost = tally(b.leads.filter((l) => l.stage === "lost" && l.lost_reason).map((l) => l.lost_reason!)).slice(0, 6);
  return (
    <>
      <Kpis items={[
        { label: tr("Show rate"), value: rate(c.showRate), hint: tr("Target {n}%. {h} of {a} audited calls", { n: b.goals.held, h: c.held, a: c.audited }) },
        { label: tr("Close rate"), value: rate(c.closeRate), hint: tr("Target {n}%. {w} won from {h} held", { n: b.goals.won, w: c.won, h: c.held }) },
        { label: tr("QIE rate"), value: rate(c.qieRate), hint: tr("Calls that should not have been booked") },
        { label: tr("Days from call to client"), value: c.daysToWin ?? "–", hint: tr("Average of clients won") },
      ]} />
      <p className="text-sm text-tertiary">{tr("Calls from the last 90 days.")} {c.waiting > 0 && <Link href={`${base}/pipeline`} className="text-brand-secondary hover:underline">{tr("{n} calls still wait for their audit.", { n: c.waiting })}</Link>}</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={tr("Why calls were QIE")}><Ranked rows={flags.map((f) => ({ ...f, label: tr(f.label) }))} empty={tr("No QIE calls yet.")} /></Card>
        <Card title={tr("Why leads were lost")}><Ranked rows={lost} empty={tr("No lost leads yet.")} /></Card>
      </div>
    </>
  );
}

function Offer({ b }: V) {
  const rows = byTier(b.leads);
  return (
    <>
      <Card title={tr("How each tier sells")} flush>
        <Table label={tr("Tiers")} head={[tr("Tier"), tr("Setup"), tr("Seat per month"), tr("Per conversation"), tr("First 60 days"), tr("Leads"), tr("Reached terms"), tr("Won"), tr("Terms to client"), tr("Value won")]} min={900}>
          {rows.map((r) => <tr key={r.tier}><Td className="font-medium whitespace-nowrap text-primary">{TIERS[r.tier].label}</Td>{[euro(TIERS[r.tier].setup), euro(TIERS[r.tier].seat), euro(TIERS[r.tier].conv), euro(firstSixtyDays(r.tier)), r.leads, r.terms, r.won, rate(pct(r.won, r.terms)), euro(r.value)].map((v, i) => <Td key={i} className="tabular-nums">{v}</Td>)}</tr>)}
        </Table>
      </Card>
      <Card title={tr("Value won by tier")}><Ranked rows={rows.map((r) => ({ label: TIERS[r.tier].label, value: r.value }))} format={(n) => euro(n)} empty={tr("No client won with a tier yet.")} /></Card>
      <p className="text-sm text-tertiary">{tr("First 60 days is setup, 2 months of seat and 15 conversations, the same example as on your website. Prices exclude VAT.")}</p>
    </>
  );
}

function CostsView({ b }: V) {
  const c = b.costs, act = actionsFor(b.demo), e = (n: number | null) => (n === null ? "" : n / 100), rows = [...c.fixed, ...Array.from({ length: Math.min(3, 20 - c.fixed.length) }, () => null)];
  return (
    <Card title={tr("What the business costs")} about={tr("These numbers feed profit and months of cash. Leave a line empty to remove it.")}>
      <form action={act.saveCosts} className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-3"><legend className="mb-3 text-sm font-semibold text-primary">{tr("Fixed costs per month")}</legend>
          {rows.map((r, i) => <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3"><Field label={tr("Cost {n}", { n: i + 1 })} name="label" maxLength={80} defaultValue={r?.label ?? ""} placeholder={r ? undefined : tr("Tool, salary, rent")} /><Field label={tr("€ a month")} name="amount" inputMode="decimal" defaultValue={r ? e(r.cents) : ""} /></div>)}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={tr("Delivery cost per client a month (€)")} name="perClient" inputMode="decimal" defaultValue={e(c.perClientCents)} /><Field label={tr("Payment fee (%)")} name="feePct" inputMode="decimal" defaultValue={c.feePct} /><Field label={tr("Plus per payment (€)")} name="feeFixed" inputMode="decimal" defaultValue={e(c.feeFixedCents)} />
          <Field label={tr("Bank balance (€)")} name="balance" inputMode="decimal" defaultValue={e(c.balanceCents)} /><Field label={tr("Balance on")} name="balanceDate" type="date" defaultValue={c.balanceDate ?? ""} />
        </div>
        <div><Submit>{tr("Save costs")}</Submit></div>
      </form>
    </Card>
  );
}

function Dictionary({ b }: V) {
  const words: [string, string][] = [
    ...PIPELINE.map((s): [string, string] => [`${STAGE_INFO[s].code} ${tr(STAGE_INFO[s].label)}`, tr(STAGE_INFO[s].exit)]),
    [tr("The 4 gate fields"), tr("Monthly revenue, how they get clients now, what one client is worth to them, and approvals within 48 hours. The database blocks S1 without them.")],
    ["BANT", tr("Need, Authority, Timeline, Budget. 0 to 2 points each. 7 or 8 sends the proposal, 5 or 6 means fix the weak letter, 4 or less means no proposal. A 0 on Need or Authority always means no.")],
    ["QIE", tr("A call that should not have been booked. The verdict is due within 48 hours of the call.")],
    [tr("First 60 days"), tr("Setup, 2 months of seat and 15 conversations. Used as the value of a deal unless you type another amount.")],
    [tr("Open pipeline"), tr("The first-60-days value of leads in S0 to S3 that reached S1.")],
    [tr("Lead to client"), tr("Of the leads that arrived in the period, the share that became clients.")],
    [tr("Show rate"), tr("Calls where the person came, out of all calls that have been audited.")],
    [tr("Close rate"), tr("Clients won, out of calls held.")],
    [tr("Profit"), tr("Money received minus payment fees, delivery cost per client and fixed costs. Before tax and VAT.")],
    [tr("Months of cash"), tr("Bank balance plus payments received since, divided by one month of costs.")],
    [tr("Minimum client value"), tr("{v}. Below this, BANT says no proposal. Change it in Goals and rules.", { v: euro(b.goals.minClientValueCents) })],
  ];
  return <Card title={tr("What each word means")}><dl className="grid gap-x-8 gap-y-5 md:grid-cols-2">{words.map(([w, m]) => <div key={w}><dt className="text-sm font-semibold text-primary">{w}</dt><dd className="mt-0.5 text-sm text-tertiary">{m}</dd></div>)}</dl></Card>;
}

export function Analytics({ b, base, params }: { b: Biz; base: string; params: Params }) {
  const days = ["30", "90", "365"].includes(params.days ?? "") ? Number(params.days) : 90;
  const now = Date.parse(b.now), rows = arrived(b.leads, now - days * DAY, now + 1), f = funnel(rows), g = b.goals;
  const steps = [
    { label: tr("Leads"), n: f.leads, from: null, target: null }, { label: tr("Call booked"), n: f.booked, from: f.leads, target: g.booked }, { label: tr("Call held"), n: f.held, from: f.booked, target: g.held },
    { label: tr("Reached terms"), n: f.terms, from: f.held, target: null }, { label: tr("Won"), n: f.won, from: f.held, target: g.won },
  ];
  const campaigns = tally(rows.flatMap((l) => (l.campaign ? [l.campaign] : []))).slice(0, 8);
  const slots = days === 30 ? 10 : days === 90 ? 13 : 12, w = days === 30 ? 3 : days === 90 ? 7 : 30;
  return (
    <Page title={tr("Analytics")} params={params} about={tr("Counts every lead that arrived in the period, wherever it is now.")}>
      <LinkTabs label={tr("Period")} tabs={[[30, "30 days"], [90, "90 days"], [365, "12 months"]].map(([d, l]) => ({ href: `${base}/analytics?days=${d}`, label: tr(String(l)), on: d === days }))} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={tr("From lead to client")} about={tr("The percentage is the share of the step before. Won is measured from calls held.")}>
          <ol className="flex flex-col gap-3.5">{steps.map((s) => { const r = s.from === null ? null : pct(s.n, s.from); return (
            <li key={s.label} className="text-sm"><span className="flex justify-between gap-3"><span className="text-secondary">{s.label}</span><span className="font-medium text-primary tabular-nums">{s.n}{r !== null && <span className="ml-2 font-normal text-tertiary">{r}%{s.target !== null && `, ${tr("target {n}%", { n: s.target })}`}</span>}</span></span>
              <span aria-hidden className="mt-1 block h-2 rounded-full bg-secondary"><span className="block h-full rounded-full bg-brand-solid" style={{ width: `${f.leads ? (s.n / f.leads) * 100 : 0}%` }} /></span></li>); })}</ol>
        </Card>
        <Card title={tr("Leads over time")}><Bars label={tr("New leads")} data={Array.from({ length: slots }, (_, i) => { const to = now - (slots - 1 - i) * w * DAY + 1; return { label: shortDate(to - w * DAY), now: arrived(b.leads, to - w * DAY, to).length }; })} /></Card>
      </div>
      <Card title={tr("Sources")} flush><SourceTable b={b} rows={bySource(rows)} /></Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={tr("Campaigns")}><Ranked rows={campaigns} empty={tr("No tagged links used yet. Create one in Campaign links.")} /></Card>
        <Card title={tr("Open leads by stage")}><Ranked rows={PIPELINE.slice(0, 4).map((s) => ({ label: `${STAGE_INFO[s].code} ${tr(STAGE_INFO[s].label)}`, value: b.leads.filter((l) => isOpen(l) && l.stage === s).length }))} empty={tr("No open leads yet.")} />{b.leads.length > 0 && <p className="mt-4 text-sm text-tertiary">{tr("Worth {v} in their first 60 days.", { v: euro(openValue(b.leads)) })}</p>}</Card>
      </div>
    </Page>
  );
}
