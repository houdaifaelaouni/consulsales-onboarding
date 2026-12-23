import Link from "next/link";
import { fullName } from "@/lib/biz/pipeline";
import { addMonths, clock, dayKey, monthKey, monthName, shortDate } from "@/lib/biz/time";
import type { Biz } from "@/lib/biz/types";
import { tr } from "@/lib/i18n/source";
import { cx } from "@/utils/cx";
import { Card, LinkButton } from "./ui";

/** A month of calls and next steps. Phones get a plain list instead of the grid. */
export function Calendar({ b, base, month }: { b: Biz; base: string; month?: string }) {
  const key = /^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "") ? month! : monthKey(b.now);
  const today = dayKey(b.now);
  const items = b.leads.filter((l) => l.stage !== "lost").flatMap((l) => [
    ...(l.call_at ? [{ id: `${l.id}c`, lead: l.id, day: dayKey(l.call_at), at: clock(l.call_at), text: fullName(l), call: true }] : []),
    ...(l.next_on ? [{ id: `${l.id}n`, lead: l.id, day: l.next_on, at: "", text: `${fullName(l)}: ${l.next_step ?? tr("next step")}`, call: false }] : []),
  ]).filter((i) => i.day.startsWith(key)).sort((x, y) => (x.day + x.at).localeCompare(y.day + y.at));
  const [y, m] = key.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => (i >= lead && i < lead + days ? `${key}-${String(i - lead + 1).padStart(2, "0")}` : null));
  const chip = (i: (typeof items)[number], cut: boolean) => (
    <Link key={i.id} href={`${base}/leads/${i.lead}`} title={i.text} className={cx("block rounded px-1.5 py-0.5 text-xs outline-brand hover:underline focus-visible:outline-2", cut && "truncate", i.call ? "bg-brand-solid text-white" : "bg-secondary text-secondary")}>{i.at && <b className="font-semibold">{i.at} </b>}{i.text}</Link>
  );
  return (
    <Card id="calendar" title={monthName(key, true)} about={tr("Calls in colour, next steps in grey.")} actions={<div className="flex gap-2"><LinkButton small href={`${base}?month=${addMonths(key, -1)}#calendar`} aria-label={tr("Previous month")}>←</LinkButton><LinkButton small href={`${base}?month=${addMonths(key, 1)}#calendar`} aria-label={tr("Next month")}>→</LinkButton></div>}>
      <div className="hidden overflow-hidden rounded-lg ring-1 ring-secondary md:block">
        <div className="grid grid-cols-7 border-b border-secondary text-xs font-medium text-tertiary">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="px-2 py-1.5">{tr(d)}</span>)}</div>
        <div className="grid grid-cols-7 gap-px bg-border-secondary">
          {cells.map((d, n) => {
            const list = items.filter((i) => i.day === d);
            return <div key={n} className={cx("flex min-h-22 min-w-0 flex-col gap-1 p-1.5", d ? "bg-primary" : "bg-secondary")}>{d && <span className={cx("flex size-5 items-center justify-center rounded-full text-xs tabular-nums", d === today ? "bg-brand-solid font-semibold text-white" : "text-tertiary")}>{Number(d.slice(8))}</span>}{list.slice(0, 3).map((i) => chip(i, true))}{list.length > 3 && <span className="px-1.5 text-xs text-tertiary">{tr("+{n} more", { n: list.length - 3 })}</span>}</div>;
          })}
        </div>
      </div>
      <ul className="flex flex-col gap-2 md:hidden">{items.map((i) => <li key={i.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-2 text-sm"><span className="text-tertiary">{shortDate(`${i.day}T12:00:00Z`)}</span>{chip(i, false)}</li>)}{!items.length && <li className="text-sm text-tertiary">{tr("Nothing planned this month.")}</li>}</ul>
    </Card>
  );
}
