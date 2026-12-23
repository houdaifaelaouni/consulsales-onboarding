import Link from "next/link";
import { BANT, firstSixtyDays, fullName, gateMissing, isOpen, PIPELINE, QIE_FLAGS, QSO, REVENUE, SOURCES, STAGE_INFO, TIER_KEYS, tierFor, TIERS, verdict, VERDICTS } from "@/lib/biz/pipeline";
import { DAY, dateTime, dayKey, euro, isoToMadrid, shortDate } from "@/lib/biz/time";
import { STAGES, type Biz, type Lead, type LogRow, type Note, type Stage } from "@/lib/biz/types";
import { dealValue, sum } from "@/lib/biz/metrics";
import { tr } from "@/lib/i18n/source";
import { cx } from "@/utils/cx";
import { actionsFor } from "./actions";
import { Area, Card, Choice, Empty, Field, LinkButton, LinkTabs, Page, StageBadge, Submit, Table, Td, Tick, VerdictBadge, type Params } from "./ui";

const link = "font-semibold text-primary outline-brand hover:underline focus-visible:outline-2";
const personName = (b: Biz, id: string | null) => { const p = b.people.find((x) => x.id === id); return p ? p.name || p.email.split("@")[0] : null; };
const VIEWS = { open: "Open", waiting: "Waiting for an answer", won: "Won", nurture: "Nurture", lost: "Lost", all: "All" } as const;
const PER_PAGE = 50;

export function Leads({ b, base, params }: { b: Biz; base: string; params: Params }) {
  const q = (params.q ?? "").trim().toLowerCase();
  const show = params.show && params.show in VIEWS ? (params.show as keyof typeof VIEWS) : q ? "all" : "open";
  const inView = { open: isOpen, waiting: (l: Lead) => l.stage === "s0" && !l.answered_at, won: (l: Lead) => l.stage === "s4", nurture: (l: Lead) => l.stage === "nurture", lost: (l: Lead) => l.stage === "lost", all: () => true };
  const rows = b.leads.filter(inView[show]).filter((l) => !q || [fullName(l), l.email, l.company, l.phone, l.campaign].some((x) => x?.toLowerCase().includes(q)));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)), page = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const to = (p: Record<string, string>) => `${base}/leads?${new URLSearchParams({ ...(q ? { q } : {}), show, ...p })}`;
  return (
    <Page title={tr("Leads")} params={params} about={tr("Everyone who filled in a form, replied or was added by hand.")}
      actions={<>{!b.demo && <LinkButton href={`${base}/export`} prefetch={false}>{tr("Download CSV")}</LinkButton>}<LinkButton kind="primary" href={`${base}/leads/new`}>{tr("Add or import")}</LinkButton></>}>
      <LinkTabs label={tr("Which leads")} tabs={(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => ({ href: `${base}/leads?${new URLSearchParams({ show: k, ...(q ? { q } : {}) })}`, label: tr(VIEWS[k]), count: b.leads.filter(inView[k]).length, on: k === show }))} />
      {q && <p role="status" className="text-sm text-tertiary">{tr("{n} results for \"{q}\".", { n: rows.length, q })} <Link href={`${base}/leads`} className="text-brand-secondary hover:underline">{tr("Clear search")}</Link></p>}
      <Card flush footer={pages > 1 && <span className="flex items-center justify-between"><span className="text-tertiary">{tr("Page {p} of {n}", { p: page, n: pages })}</span><span className="flex gap-2">{page > 1 && <LinkButton small href={to({ page: String(page - 1) })}>{tr("Previous")}</LinkButton>}{page < pages && <LinkButton small href={to({ page: String(page + 1) })}>{tr("Next")}</LinkButton>}</span></span>}>
        {rows.length ? (
          <Table label={tr("Leads")} min={860} head={[tr("Lead"), tr("Source"), tr("Stage"), tr("Value"), tr("Next step"), tr("Owner"), tr("Arrived")]}>
            {rows.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((l) => { const v = verdict(l, b.goals.minClientValueCents); const late = l.next_on !== null && l.next_on < dayKey(b.now) && l.stage !== "lost"; return (
              <tr key={l.id}><Td className="max-w-60"><Link href={`${base}/leads/${l.id}`} className={link}>{fullName(l)}</Link><span className="block truncate text-tertiary">{l.company ?? l.email ?? l.phone}</span></Td>
                <Td className="whitespace-nowrap">{tr(SOURCES[l.source])}{l.quiz_score !== null && <span className="block text-xs text-tertiary">{tr("Quiz {n}/100", { n: l.quiz_score })}</span>}</Td>
                <Td><span className="flex flex-wrap gap-1.5"><StageBadge stage={l.stage} /><VerdictBadge v={v.verdict} total={v.total} /></span></Td><Td className="tabular-nums">{l.tier ? euro(dealValue(l)) : "–"}</Td>
                <Td className={cx("min-w-40", late && "text-error-primary")}>{l.next_step ?? "–"}{l.next_on && <span className="block text-xs">{late ? tr("Late since {d}", { d: shortDate(`${l.next_on}T12:00:00Z`) }) : shortDate(`${l.next_on}T12:00:00Z`)}</span>}</Td>
                <Td>{personName(b, l.owner_id) ?? "–"}</Td><Td className="whitespace-nowrap">{shortDate(l.created_at)}</Td></tr>); })}
          </Table>
        ) : <Empty title={tr("No leads here")}>{q ? tr("Try another name, email or company.") : tr("Nothing matches this tab right now.")}</Empty>}
      </Card>
    </Page>
  );
}

export function Pipeline({ b, base, params }: { b: Biz; base: string; params: Params }) {
  const now = Date.parse(b.now);
  return (
    <Page title={tr("Pipeline")} params={params} about={tr("One 45-minute call covers S1 to S3. Open a lead to move it.")} actions={<LinkButton kind="primary" href={`${base}/leads/new`}>{tr("Add a lead")}</LinkButton>}>
      <div role="region" aria-label={tr("Pipeline")} tabIndex={0} className="-mx-4 overflow-x-auto px-4 pb-2 outline-brand focus-visible:outline-2 md:-mx-8 md:px-8">
        <ol className="grid min-w-[1080px] grid-cols-5 gap-3">
          {PIPELINE.map((s) => {
            const rows = b.leads.filter((l) => l.stage === s && (s !== "s4" || now - Date.parse(l.won_at ?? l.stage_since) < 90 * DAY)).sort((x, y) => (x.next_on ?? "9").localeCompare(y.next_on ?? "9") || x.stage_since.localeCompare(y.stage_since));
            return (
              <li key={s} className="flex min-w-0 flex-col gap-2 rounded-xl bg-secondary p-2.5">
                <div className="px-1"><h2 className="flex items-baseline justify-between gap-2 text-sm font-semibold text-primary"><span>{STAGE_INFO[s].code} {tr(STAGE_INFO[s].label)}</span><span className="font-medium text-tertiary tabular-nums">{rows.length}</span></h2>
                  <p className="text-xs text-tertiary tabular-nums">{s === "s0" ? tr("No price yet") : euro(sum(rows, dealValue))}</p>
                  <p className="mt-1.5 min-h-20 text-xs text-tertiary">{tr(STAGE_INFO[s].exit)}</p></div>
                <ul className="flex flex-col gap-2">
                  {rows.slice(0, 15).map((l) => { const v = verdict(l, b.goals.minClientValueCents), days = Math.floor((now - Date.parse(l.stage_since)) / DAY), late = l.next_on !== null && l.next_on < dayKey(now); return (
                    <li key={l.id} className="relative flex flex-col gap-1.5 rounded-lg bg-primary p-3 ring-1 ring-secondary ring-inset hover:ring-primary">
                      <Link href={`${base}/leads/${l.id}`} className={cx(link, "truncate text-sm after:absolute after:inset-0")}>{fullName(l)}</Link><span className="truncate text-xs text-tertiary">{l.company ?? l.email ?? l.phone}</span>
                      <span className="flex flex-wrap gap-1"><VerdictBadge v={v.verdict} total={v.total} /></span>
                      <span className={cx("text-xs", late ? "text-error-primary" : "text-tertiary")}>{l.next_step ? `${l.next_step}${l.next_on ? `, ${shortDate(`${l.next_on}T12:00:00Z`)}` : ""}` : tr(days === 1 ? "1 day here" : "{n} days here", { n: days })}</span>
                    </li>); })}
                  {rows.length > 15 && <li><Link href={`${base}/leads`} className="px-1 text-xs font-medium text-brand-secondary hover:underline">{tr("+{n} more", { n: rows.length - 15 })}</Link></li>}
                  {!rows.length && <li className="rounded-lg border border-dashed border-secondary px-3 py-5 text-center text-xs text-tertiary">{tr("Empty")}</li>}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="text-sm text-tertiary">{tr("S4 shows the last 90 days.")} <Link href={`${base}/leads?show=nurture`} className="text-brand-secondary hover:underline">{tr("{n} in nurture", { n: b.leads.filter((l) => l.stage === "nurture").length })}</Link>, <Link href={`${base}/leads?show=lost`} className="text-brand-secondary hover:underline">{tr("{n} lost", { n: b.leads.filter((l) => l.stage === "lost").length })}</Link>.</p>
    </Page>
  );
}

const owners = (b: Biz) => Object.fromEntries(b.people.map((p) => [p.id, p.name || p.email]));
const labels = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tr(v)]));
const Contact = ({ l }: { l?: Lead }) => (
  <>
    <Field label={tr("First name")} name="first_name" required maxLength={80} defaultValue={l?.first_name} /><Field label={tr("Last name")} name="last_name" maxLength={80} defaultValue={l?.last_name ?? ""} />
    <Field label={tr("Email")} name="email" type="email" maxLength={160} defaultValue={l?.email ?? ""} /><Field label={tr("Phone")} name="phone" type="tel" maxLength={40} defaultValue={l?.phone ?? ""} />
    <Field label={tr("Company")} name="company" maxLength={120} defaultValue={l?.company ?? ""} /><Field label={tr("Website")} name="website" maxLength={280} defaultValue={l?.website ?? ""} />
    <Field label={tr("LinkedIn")} name="linkedin" maxLength={280} defaultValue={l?.linkedin ?? ""} /><Choice label={tr("Where they came from")} name="source" defaultValue={l?.source ?? "outbound"} options={labels(SOURCES)} />
  </>
);
const grid = "grid gap-4 sm:grid-cols-2";
const Save = ({ children }: { children: string }) => <div className="sm:col-span-2"><Submit>{children}</Submit></div>;

export function NewLead({ b, base, params }: { b: Biz; base: string; params: Params }) {
  const act = actionsFor(b.demo);
  return (
    <Page title={tr("Add leads")} params={params} back={{ href: `${base}/leads`, label: tr("Leads") }}>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title={tr("One lead")} about={tr("An email, a phone number or a LinkedIn link is enough.")}><form action={act.saveLead.bind(null, null)} className={grid}><Contact /><Save>{tr("Add lead")}</Save></form></Card>
        <Card title={tr("Import your Google Sheet")}>
          <form action={act.importLeads} className="flex flex-col gap-4">
            <p className="text-sm text-tertiary">{tr("In the Sheet open a tab, then File, Download, CSV. Do this for each tab: Leads, Tool leads and Guide leads. You can repeat it safely, rows already here are skipped.")}</p>
            <Field label={tr("CSV file")} name="file" type="file" accept=".csv,text/csv" required className="[&_input]:py-2" /><div><Submit kind="secondary">{tr("Import")}</Submit></div>
          </form>
        </Card>
      </div>
    </Page>
  );
}

export function LeadPage({ b, base, params, lead: l, notes, log }: { b: Biz; base: string; params: Params; lead: Lead; notes: Note[]; log: LogRow[] }) {
  const act = actionsFor(b.demo), save = act.saveLead.bind(null, l.id);
  const v = verdict(l, b.goals.minClientValueCents), missing = gateMissing(l);
  const fit = l.client_value_cents === null || l.client_value_cents < b.goals.minClientValueCents ? null : tierFor(l.client_value_cents);
  const history = [
    ...notes.map((n) => ({ key: n.id, at: n.at, who: n.author, title: n.body, note: true })),
    ...log.filter((x) => x.entity === "lead" && x.entity_id === l.id).map((x) => ({ key: String(x.id), at: x.at, who: x.actor, note: false, title: x.detail.to ? (x.detail.from ? tr("Moved from {a} to {b}", { a: STAGE_INFO[x.detail.from].label, b: STAGE_INFO[x.detail.to].label }) : tr("Lead created")) : tr("Details changed") })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const links = ([[l.email && `mailto:${l.email}`, l.email], [l.phone && `tel:${l.phone.replace(/[^\d+]/g, "")}`, l.phone], [l.linkedin, "LinkedIn"], [l.website, tr("Website")]] as const).filter(([h]) => h);
  return (
    <Page title={fullName(l)} params={params} back={{ href: `${base}/leads`, label: tr("Leads") }}
      about={<span className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><StageBadge stage={l.stage} /><VerdictBadge v={v.verdict} total={v.total} />{l.company && <span>{l.company}</span>}{links.map(([h, x]) => <a key={h} href={h!} {...(h!.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})} className="text-brand-secondary outline-brand hover:underline focus-visible:outline-2">{x}</a>)}</span>}
      actions={l.stage === "s0" && !l.answered_at && <form action={act.answered.bind(null, l.id)}><Submit>{tr("I answered them")}</Submit></form>}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card id="stage" title={tr("Stage")} about={tr(STAGE_INFO[l.stage].exit)}>
            <form action={save} className={grid}>
              <Choice label={tr("Stage")} name="stage" defaultValue={l.stage} options={Object.fromEntries(STAGES.map((s: Stage) => [s, `${s.startsWith("s") ? `${STAGE_INFO[s].code} ` : ""}${tr(STAGE_INFO[s].label)}`]))} />
              <Field label={tr("Why lost (only for Lost)")} name="lost_reason" maxLength={300} defaultValue={l.lost_reason ?? ""} />
              <Choice label={tr("Tier")} name="tier" blank={tr("Not decided")} defaultValue={l.tier ?? ""} options={Object.fromEntries(TIER_KEYS.map((k) => [k, `${TIERS[k].label} (${euro(firstSixtyDays(k))})`]))} hint={fit ? tr("Their client value fits {t}.", { t: TIERS[fit].label }) : undefined} />
              <Field label={tr("Value of the first 60 days (€)")} name="value" inputMode="decimal" defaultValue={l.value_cents === null ? "" : l.value_cents / 100} hint={tr("Empty uses the tier: setup, 2 months of seat, 15 conversations.")} />
              <Field label={tr("Next step")} name="next_step" maxLength={200} defaultValue={l.next_step ?? ""} /><Field label={tr("Do it on")} name="next_on" type="date" defaultValue={l.next_on ?? ""} />
              <Choice label={tr("Owner")} name="owner_id" blank={tr("Nobody")} defaultValue={l.owner_id ?? ""} options={owners(b)} /><Save>{tr("Save stage")}</Save>
            </form>
          </Card>
          <Card id="gate" title={tr("The 4 gate fields")} about={missing.length ? tr("Needed before S1. Still missing: {list}.", { list: missing.join(", ") }) : tr("Complete. This lead can move to S1.")}>
            <form action={save} className={grid}>
              <Choice label={tr("Monthly revenue")} name="revenue_band" blank={tr("Not asked")} defaultValue={l.revenue_band ?? ""} options={labels(REVENUE)} /><Field label={tr("How they get clients now")} name="channel" maxLength={200} defaultValue={l.channel ?? ""} />
              <Field label={tr("What one client is worth to them (€)")} name="client_value" inputMode="decimal" defaultValue={l.client_value_cents === null ? "" : l.client_value_cents / 100} hint={tr("Your minimum is {v}.", { v: euro(b.goals.minClientValueCents) })} />
              <Choice label={tr("Approves within 48 hours")} name="approves_48h" blank={tr("Not asked")} defaultValue={l.approves_48h === null ? "" : l.approves_48h ? "yes" : "no"} options={{ yes: tr("Yes"), no: tr("No") }} /><Save>{tr("Save gate")}</Save>
            </form>
          </Card>
          <Card id="bant" title={tr("Call score (BANT)")} about={<><b className={cx("font-semibold", v.verdict === "send" ? "text-success-primary" : v.verdict === "no" ? "text-error-primary" : "text-primary")}>{v.total === null ? "" : `${v.total}/8. `}{tr(VERDICTS[v.verdict])}.</b> {tr("7 or 8 unlocks S3.")}</>}>
            <form action={save} className={grid}>
              {BANT.map((q) => <Choice key={q.key} label={tr(q.label)} name={q.key} blank={tr("Not asked")} defaultValue={l[q.key] ?? ""} options={{ 0: `0 · ${tr(q[0])}`, 1: `1 · ${tr(q[1])}`, 2: `2 · ${tr(q[2])}` }} />)}
              <Field className="sm:col-span-2" label={tr("Go ahead anyway because")} name="override_reason" maxLength={500} defaultValue={l.override_reason ?? ""} hint={tr("A reason here unlocks S3 with a lower score.")} /><Save>{tr("Save score")}</Save>
            </form>
          </Card>
          <Card id="call" title={tr("The call and its 48-hour audit")}>
            <form action={save} className={grid}>
              <Field label={tr("Call time (Madrid)")} name="call_at" type="datetime-local" defaultValue={l.call_at ? isoToMadrid(l.call_at) : ""} /><Choice label={tr("Audit")} name="qso" defaultValue={l.qso} options={labels(QSO)} />
              <fieldset className="flex flex-col gap-2 sm:col-span-2"><legend className="mb-2 text-sm font-medium text-secondary">{tr("If QIE, why?")}</legend><div className="grid gap-2 sm:grid-cols-2">{Object.entries(QIE_FLAGS).map(([k, x]) => <Tick key={k} name="qie_flags" value={k} label={tr(x)} defaultChecked={l.qie_flags.includes(k)} />)}</div></fieldset><Save>{tr("Save call")}</Save>
            </form>
          </Card>
          <Card id="contact" title={tr("Contact")}><form action={save} className={grid}><Contact l={l} /><Save>{tr("Save contact")}</Save></form></Card>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Card title={tr("What we know")}>
            <dl className="flex flex-col gap-2.5 text-sm">{([[tr("Arrived"), dateTime(l.created_at)], [tr("Source"), tr(SOURCES[l.source])], [tr("Campaign"), l.campaign], [tr("Quiz"), l.quiz_score === null ? null : `${l.quiz_score}/100`], [tr("Call"), l.call_at && dateTime(l.call_at)]] as [string, string | null][]).filter(([, x]) => x).map(([k, x]) => <div key={k} className="flex justify-between gap-3"><dt className="text-tertiary">{k}</dt><dd className="min-w-0 text-right break-words text-primary">{x}</dd></div>)}</dl>
            {l.message && <p className="mt-4 max-h-72 overflow-y-auto rounded-lg bg-secondary p-3 text-sm break-words whitespace-pre-wrap text-secondary" tabIndex={0}>{l.message}</p>}
          </Card>
          <Card title={tr("History")}>
            <form action={act.addNote.bind(null, l.id)} className="flex flex-col gap-3"><Area label={tr("Add a note")} name="body" required maxLength={2000} /><div><Submit kind="secondary" small>{tr("Add note")}</Submit></div></form>
            <ol className="mt-5 flex flex-col gap-4 border-l border-secondary pl-4">{history.map((h) => <li key={h.key} className="text-sm"><p className={cx("break-words whitespace-pre-wrap", h.note ? "text-primary" : "text-tertiary")}>{h.title}</p><p className="mt-0.5 text-xs text-tertiary">{dateTime(h.at)}{personName(b, h.who) && `, ${personName(b, h.who)}`}</p></li>)}{!history.length && <li className="text-sm text-tertiary">{tr("Nothing yet.")}</li>}</ol>
          </Card>
          {b.me.isAdmin && <details className="rounded-xl px-5 py-4 text-sm ring-1 ring-secondary ring-inset"><summary className="cursor-pointer text-tertiary">{tr("Delete this lead")}</summary><p className="my-3 text-secondary">{tr("This removes the contact, the score and the notes for good.")}</p><form action={act.deleteLead.bind(null, l.id)}><Submit kind="danger" small>{tr("Delete for good")}</Submit></form></details>}
        </div>
      </div>
    </Page>
  );
}
