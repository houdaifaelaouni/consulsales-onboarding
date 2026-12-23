import Link from "next/link";
import { Badge } from "@/components/base/badges/badges";
import { canOpen, AREAS, JOBS } from "@/lib/biz/access";
import { hits, RULES } from "@/lib/biz/alerts";
import { bySource, payments, sum } from "@/lib/biz/metrics";
import { SOURCES, STAGE_INFO } from "@/lib/biz/pipeline";
import { problemList } from "@/lib/biz/seo";
import { dateTime, dayKey, euro, shortDate } from "@/lib/biz/time";
import type { Biz } from "@/lib/biz/types";
import { tr } from "@/lib/i18n/source";
import { actionsFor } from "./actions";
import { LinkBuilder } from "./link-builder";
import { Card, Choice, Empty, Field, Kpis, LinkTabs, Page, Submit, Table, Td, Tick, type Params } from "./ui";

type V = { b: Biz; base: string; params: Params };
const day = (d: string) => shortDate(`${d}T12:00:00Z`);
const KINDS = { setup: "Setup", seat: "Seat", conversations: "Conversations", other: "Other" };

export function Payments({ b, base, params }: V) {
  const act = actionsFor(b.demo), today = dayKey(b.now), all = payments(b);
  const late = all.filter((p) => !p.paid && p.due < today), open = all.filter((p) => !p.paid), paid = all.filter((p) => p.paid);
  const VIEWS = { all: [tr("All"), all], open: [tr("Waiting"), open], late: [tr("Late"), late], paid: [tr("Paid"), paid] } as const;
  const show = params.show && params.show in VIEWS ? (params.show as keyof typeof VIEWS) : "all", rows = VIEWS[show][1];
  const total = (r: typeof all) => euro(sum(r, (p) => p.cents));
  return (
    <Page title={tr("Payments")} params={params} about={tr("Stage payments come from the client portal by themselves. Add everything else here: seats, conversations and transfers.")}>
      <Kpis items={[{ label: tr("Paid this month"), value: total(paid.filter((p) => p.paid!.slice(0, 7) === today.slice(0, 7))) }, { label: tr("Waiting"), value: total(open), hint: tr(open.length === 1 ? "1 payment" : "{n} payments", { n: open.length }) }, { label: tr("Late"), value: total(late), hint: late.length ? tr("Oldest due {d}", { d: day(late.at(-1)!.due) }) : tr("Nothing is late") }, { label: tr("Paid in total"), value: total(paid) }]} />
      <LinkTabs label={tr("Which payments")} tabs={(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => ({ href: `${base}/payments?show=${k}`, label: VIEWS[k][0], count: VIEWS[k][1].length, on: k === show }))} />
      <Card flush>
        {rows.length ? (
          <Table label={tr("Payments")} min={760} head={[tr("Client"), tr("For"), tr("Amount"), tr("Due"), tr("Status"), tr("Action")]}>
            {rows.slice(0, 200).map((p) => (
              <tr key={p.id}><Td className="font-medium text-primary">{p.clientId && !b.demo ? <Link href={`${base}/clients/${p.clientId}`} className="outline-brand hover:underline focus-visible:outline-2">{p.label}</Link> : p.label}</Td>
                <Td>{p.manual ? tr(KINDS[p.kind as keyof typeof KINDS]) : tr("Portal {k}", { k: p.kind })}</Td><Td className="tabular-nums">{euro(p.cents, p.cents % 100 ? 2 : 0)}</Td><Td className="whitespace-nowrap">{day(p.due)}</Td>
                <Td><Badge size="sm" color={p.paid ? "success" : p.due < today ? "error" : "gray"}>{p.paid ? tr("Paid {d}", { d: day(p.paid) }) : p.due < today ? tr("Late") : tr("Waiting")}</Badge></Td>
                <Td>{p.manual ? <span className="flex gap-1">{!p.paid && <form action={act.markPaid.bind(null, p.id)}><Submit kind="secondary" small aria-label={tr("Mark {x} as paid", { x: p.label })}>{tr("Paid")}</Submit></form>}<form action={act.deleteIncome.bind(null, p.id)}><Submit kind="danger" small aria-label={tr("Delete payment from {x}", { x: p.label })}>{tr("Delete")}</Submit></form></span> : <span className="text-xs text-tertiary">{tr("In the portal")}</span>}</Td></tr>
            ))}
          </Table>
        ) : <Empty title={tr("No payments here")} />}
      </Card>
      {rows.length > 200 && <p className="text-sm text-tertiary">{tr("Showing the newest 200.")}</p>}
      <Card title={tr("Add a payment")}>
        <form action={act.addIncome} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label={tr("Client")} name="label" required maxLength={120} /><Choice label={tr("For")} name="kind" options={Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, tr(v)]))} defaultValue="seat" /><Field label={tr("Amount (€)")} name="amount" inputMode="decimal" required /><Field label={tr("Due on")} name="due_on" type="date" required defaultValue={today} /><Field label={tr("Paid on (if paid)")} name="paid_on" type="date" />
          <div className="sm:col-span-2 lg:col-span-5"><Submit>{tr("Add payment")}</Submit></div>
        </form>
      </Card>
    </Page>
  );
}

export function Links({ b, params }: V) {
  const pages: Record<string, string> = { "/": tr("Home"), "/guides/": tr("Free guides"), "/book.html": tr("Book a call"), ...Object.fromEntries((b.seo?.pages ?? []).filter((p) => p.path !== "/").map((p) => [p.path, p.path])) };
  const rows = canOpen(b.me, "leads") || canOpen(b.me, "analytics") ? bySource(b.leads) : [];
  return (
    <Page title={tr("Campaign links")} params={params} about={tr("Use one link per post, ad or email. When someone becomes a lead, you see which one brought them. It works when they fill in a form on the page the link opens.")}>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title={tr("Make a link")}><LinkBuilder site={b.goals.websiteUrl} pages={pages} /></Card>
        <Card title={tr("Leads so far")}>{rows.length ? <dl className="flex flex-col gap-2 text-sm">{rows.map((r) => <div key={r.source} className="flex justify-between"><dt className="text-tertiary">{tr(SOURCES[r.source])}</dt><dd className="font-medium text-primary tabular-nums">{r.leads}</dd></div>)}</dl> : <p className="text-sm text-tertiary">{tr("Nothing to show yet.")}</p>}</Card>
      </div>
    </Page>
  );
}

export function Seo({ b, params }: V) {
  const act = actionsFor(b.demo), r = b.seo, list = r ? problemList(r) : [];
  const check = <form action={act.checkWebsite}><Submit>{r ? tr("Check again") : tr("Check my website")}</Submit></form>;
  return (
    <Page title={tr("Website SEO")} params={params} actions={r && check} about={r ? tr("{site}, checked {d}.", { site: r.site, d: dateTime(r.at) }) : tr("Reads every page in your sitemap and lists what to fix first.")}>
      {!r ? <Card><Empty title={tr("Not checked yet")} action={check}>{tr("It takes a few seconds and changes nothing on the website.")}</Empty></Card> : (
        <>
          <Kpis items={[{ label: tr("Score"), value: `${r.score}/100` }, { label: tr("Pages checked"), value: r.pages.length }, { label: tr("Pages with problems"), value: r.pages.filter((p) => p.problems.length).length }, { label: tr("Kinds of problem"), value: list.length }]} />
          <Card title={tr("Fix in this order")}>
            {list.length ? <ol className="flex flex-col divide-y divide-secondary">{list.map((p) => <li key={p.key} className="py-3.5 first:pt-0 last:pb-0"><p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">{tr(p.label)}<Badge size="sm" color={p.weight >= 25 ? "error" : p.weight >= 15 ? "warning" : "gray"}>{tr(p.paths.length === 1 ? "1 page" : "{n} pages", { n: p.paths.length })}</Badge></p><p className="mt-0.5 text-sm text-secondary">{tr(p.fix)}</p><p className="mt-1 text-xs break-words text-tertiary">{p.paths.slice(0, 6).join(", ")}{p.paths.length > 6 && ` ${tr("and {n} more", { n: p.paths.length - 6 })}`}</p></li>)}</ol> : <Empty title={tr("Nothing to fix")} />}
          </Card>
          <Card title={tr("Every page")} flush><Table label={tr("Pages")} head={[tr("Page"), tr("Title in Google"), tr("Score")]}>{r.pages.map((p) => <tr key={p.path}><Td className="max-w-60"><a href={new URL(p.path, r.site).toString()} target="_blank" rel="noreferrer" className="block truncate font-medium text-primary outline-brand hover:underline focus-visible:outline-2">{p.path}</a></Td><Td>{p.title || "–"}</Td><Td className="tabular-nums">{p.score}</Td></tr>)}</Table></Card>
          <p className="text-sm text-tertiary">{tr("This checks the pages themselves. Rankings and clicks need Google Search Console, which is not connected.")}</p>
        </>
      )}
    </Page>
  );
}

const THINGS: Record<string, string> = { lead: "a lead", lead_note: "a note", income: "a payment", team_access: "someone's access", biz_setting: "the settings" };
export function ActivityLog({ b, base, params }: V) {
  const who = (id: string | null) => { const p = b.people.find((x) => x.id === id); return p ? p.name || p.email.split("@")[0] : tr("The website"); };
  const words = (x: Biz["log"][number]) => x.detail.to && x.detail.from ? tr("moved a lead from {a} to {b}", { a: STAGE_INFO[x.detail.from].label, b: STAGE_INFO[x.detail.to].label }) : tr(x.action === "insert" ? "added {x}" : x.action === "delete" ? "deleted {x}" : "changed {x}", { x: tr(THINGS[x.entity] ?? x.entity) });
  return (
    <Page title={tr("Activity")} params={params} about={tr("The last 300 changes. Names and contact details are never written here.")}>
      <Card flush={b.log.length > 0}>
        {b.log.length ? <Table label={tr("Activity")} head={[tr("When"), tr("Who"), tr("What"), tr("Details")]}>{b.log.map((x) => <tr key={x.id}><Td className="whitespace-nowrap">{dateTime(x.at)}</Td><Td className="font-medium text-primary">{who(x.actor)}</Td><Td>{x.entity === "lead" && x.action !== "delete" && canOpen(b.me, "leads") ? <Link href={`${base}/leads/${x.entity_id}`} className="outline-brand hover:underline focus-visible:outline-2">{words(x)}</Link> : words(x)}</Td><Td className="text-tertiary">{x.detail.fields?.map((f) => f.replace(/_/g, " ")).join(", ") || "–"}</Td></tr>)}</Table> : <Empty title={tr("Nothing yet")}>{tr("Every change to leads, payments, access and settings shows up here.")}</Empty>}
      </Card>
    </Page>
  );
}

export function Alerts({ b, base, params }: V) {
  const act = actionsFor(b.demo), rules = b.rules.filter((r) => b.me.isAdmin || !RULES.find((d) => d.id === r.id)!.money);
  return (
    <Page title={tr("Alerts")} params={params} about={tr("Each alert is a sentence. Change its number, or switch it off. Active alerts show on the dashboard.")}>
      <form action={act.saveRules} className="flex flex-col gap-4">
        <ul className="flex flex-col divide-y divide-secondary rounded-xl bg-primary ring-1 ring-secondary ring-inset">
          {rules.map((r) => {
            const d = RULES.find((x) => x.id === r.id)!, [before, after] = tr(d.sentence).split("{n}"), h = r.on ? hits(r, b) : [];
            return (
              <li key={r.id} className="flex flex-col gap-2 p-5">
                <div className="flex items-start gap-3 text-sm text-primary"><input type="checkbox" name={`${r.id}_on`} defaultChecked={r.on} aria-label={tr(d.sentence).replace("{n}", String(r.n))} className="mt-2 size-4 shrink-0 accent-(--color-brand-600) outline-brand focus-visible:outline-2" />
                  <p className="leading-8">{before}<input type="number" name={`${r.id}_n`} min={1} max={d.max} required defaultValue={r.n} aria-label={tr("Number")} className="mx-1 h-8 w-18 rounded-md bg-primary px-2 text-center text-md ring-1 ring-primary outline-brand ring-inset focus-visible:outline-2 md:text-sm" />{after}</p></div>
                <div className="pl-7 text-sm">{!r.on ? <span className="text-tertiary">{tr("Off")}</span> : h.length ? <><span className="font-medium text-error-primary">{tr(h.length === 1 ? "1 now" : "{n} now", { n: h.length })}</span><span className="text-tertiary">: {h.slice(0, 3).map((x, i) => <span key={x.key}>{i > 0 && "; "}<Link href={`${base}${x.path}`} className="outline-brand hover:text-primary hover:underline focus-visible:outline-2">{x.text}</Link></span>)}{h.length > 3 && ` ${tr("and {n} more", { n: h.length - 3 })}`}</span></> : <span className="text-tertiary">{tr("All clear")}</span>}</div>
              </li>
            );
          })}
        </ul>
        <div><Submit>{tr("Save alerts")}</Submit></div>
      </form>
    </Page>
  );
}

const Access = ({ job, areas }: { job: string; areas: string[] }) => (
  <>
    <Choice label={tr("Job")} name="job" defaultValue={job} options={Object.fromEntries(JOBS.map((j) => [j.key, tr(j.label)]))} hint={tr("A job sets its own areas. Choose Custom to use the ticks.")} />
    <fieldset><legend className="mb-2 text-sm font-medium text-secondary">{tr("Areas (Custom only)")}</legend><div className="grid gap-2.5 sm:grid-cols-2">{AREAS.map((a) => <Tick key={a.key} name="areas" value={a.key} label={tr(a.label)} hint={tr(a.hint)} defaultChecked={areas.includes(a.key)} />)}</div></fieldset>
  </>
);
export function Team({ b, params }: V) {
  const act = actionsFor(b.demo);
  return (
    <Page title={tr("Team")} params={params} about={tr("Each person sees only what their job needs. Money, keys and this page stay with admins.")}>
      <Card title={tr("People")}>
        <ul className="flex flex-col divide-y divide-secondary">
          {b.people.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="text-sm font-semibold text-primary">{p.name || p.email.split("@")[0]}</p><p className="truncate text-sm text-tertiary">{p.email}</p></div><Badge size="sm" color={p.is_admin ? "brand" : "gray"}>{p.is_admin ? tr("Admin, sees everything") : tr(JOBS.find((j) => j.key === p.job)?.label ?? "Custom")}</Badge></div>
              {!p.is_admin && <><p className="text-sm text-secondary">{(p.areas ?? []).map((a) => tr(AREAS.find((x) => x.key === a)?.label ?? a)).join(", ") || tr("No areas")}</p>
                <details className="text-sm"><summary className="w-fit cursor-pointer font-medium text-brand-secondary">{tr("Change access")}</summary><form action={act.saveAccess.bind(null, p.id)} className="mt-4 flex flex-col gap-4"><Access job={p.job ?? "custom"} areas={p.areas ?? []} /><div><Submit>{tr("Save access")}</Submit></div></form><form action={act.removeAccess.bind(null, p.id)} className="mt-3"><Submit kind="danger" small>{tr("Remove access")}</Submit></form></details></>}
            </li>
          ))}
        </ul>
        {!b.people.length && <Empty title={tr("Nobody yet")} />}
      </Card>
      <Card title={tr("Give someone access")} about={tr("They need an account first: ask them to sign up on the login page.")}><form action={act.saveAccess.bind(null, null)} className="flex flex-col gap-4"><Field label={tr("Their email")} name="email" type="email" required maxLength={160} className="sm:max-w-sm" /><Access job="bdr" areas={[]} /><div><Submit>{tr("Give access")}</Submit></div></form></Card>
    </Page>
  );
}

export function Settings({ b, params }: V) {
  const act = actionsFor(b.demo), g = b.goals;
  return (
    <Page title={tr("Goals and rules")} params={params} about={tr("The dashboard measures everything against these numbers.")}>
      <Card><form action={act.saveGoals} className="grid gap-5 sm:grid-cols-2">
        <Field label={tr("New clients a month")} name="clientsPerMonth" type="number" min={1} max={50} required defaultValue={g.clientsPerMonth} /><Field label={tr("Most clients you can start a month")} name="capacityPerMonth" type="number" min={1} max={50} required defaultValue={g.capacityPerMonth} />
        <Field label={tr("Leads that book a call (%)")} name="booked" type="number" min={1} max={100} required defaultValue={g.booked} /><Field label={tr("Booked calls that happen (%)")} name="held" type="number" min={1} max={100} required defaultValue={g.held} />
        <Field label={tr("Calls that become clients (%)")} name="won" type="number" min={1} max={100} required defaultValue={g.won} /><Field label={tr("Minimum client value (€)")} name="minClientValue" inputMode="decimal" required defaultValue={g.minClientValueCents / 100} hint={tr("Below this, the score says no proposal and the database locks S3.")} />
        <Field label={tr("Website")} name="websiteUrl" required maxLength={200} defaultValue={g.websiteUrl} className="sm:col-span-2" /><div className="sm:col-span-2"><Submit>{tr("Save")}</Submit></div>
      </form></Card>
    </Page>
  );
}
