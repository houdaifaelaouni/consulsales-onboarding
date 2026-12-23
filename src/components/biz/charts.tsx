import { tr } from "@/lib/i18n/source";
import { cx } from "@/utils/cx";

const Table = ({ label, head, rows }: { label: string; head: string[]; rows: string[][] }) => (
  <table className="sr-only"><caption>{label}</caption><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>
);

/** Vertical bars from zero. `before` adds the same stretch of the previous period in grey. Hover or tap a column for its numbers. */
export function Bars({ label, data, format = String, height = 180, names }: {
  label: string; data: { label: string; now: number; before?: number }[]; format?: (n: number) => string; height?: number; names?: [string, string];
}) {
  const max = Math.max(...data.flatMap((d) => [d.now, d.before ?? 0]), 0);
  const min = Math.min(...data.map((d) => d.now), 0);
  const span = max - min || 1, up = (max / span) * 100;
  const every = Math.ceil(data.length / 6);
  return (
    <figure className="flex flex-col gap-2">
      {names && <figcaption className="flex gap-4 text-xs text-tertiary"><span className="flex items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-sm bg-brand-solid" />{names[0]}</span><span className="flex items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-sm bg-quaternary" />{names[1]}</span></figcaption>}
      <Table label={label} head={[tr("When"), ...(names ?? [label])]} rows={data.map((d) => [d.label, format(d.now), ...(d.before === undefined ? [] : [format(d.before)])])} />
      <div aria-hidden className="flex gap-3">
        <div className="relative w-12 shrink-0 text-right text-xs text-tertiary tabular-nums" style={{ height }}><span className="absolute top-0 right-0 -translate-y-1/2">{format(max)}</span>{max > 0 && <span className="absolute right-0 -translate-y-1/2" style={{ top: `${up}%` }}>{format(0)}</span>}</div>
        <div className="relative flex min-w-0 flex-1" style={{ height }}>
          <span className="absolute inset-x-0 border-t border-dashed border-secondary" style={{ top: 0 }} /><span className="absolute inset-x-0 border-t border-primary" style={{ top: `${up}%` }} />
          {data.map((d, i) => (
            <div key={i} className="group relative flex h-full min-w-0 flex-1 justify-center gap-0.5 px-0.5 hover:bg-primary_hover">
              {[d.before, d.now].map((v, j) => v !== undefined && (
                <span key={j} className="relative h-full w-full max-w-6"><span className={cx("absolute inset-x-0", v >= 0 ? "rounded-t-sm" : "rounded-b-sm", j ? (v < 0 ? "bg-error-solid" : "bg-brand-solid") : "bg-quaternary")} style={{ height: `${(Math.abs(v) / span) * 100}%`, top: v >= 0 ? `${up - (v / span) * 100}%` : `${up}%` }} /></span>
              ))}
              <span className={cx("pointer-events-none absolute top-1 z-10 hidden rounded-md bg-primary-solid px-2.5 py-1.5 text-xs whitespace-nowrap text-white group-hover:block", i > data.length / 2 ? "right-1/2" : "left-1/2")}><b className="block font-semibold">{d.label}</b>{names ? `${names[0]}: ` : ""}{format(d.now)}{d.before !== undefined && names && <span className="block opacity-80">{names[1]}: {format(d.before)}</span>}</span>
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="ml-15 flex text-xs text-tertiary">{data.map((d, i) => <span key={i} className="min-w-0 flex-1 text-center whitespace-nowrap">{i % every === 0 ? <span className="inline-block -translate-x-0">{d.label}</span> : null}</span>)}</div>
    </figure>
  );
}

/** A ranked list with one bar per row, all measured against the largest. */
export function Ranked({ rows, format = String, empty }: { rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string; empty: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (!rows.some((r) => r.value > 0)) return <p className="text-sm text-tertiary">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label} className="flex flex-col gap-1 text-sm">
          <span className="flex justify-between gap-3"><span className="min-w-0 truncate text-secondary">{r.label}</span><span className="shrink-0 font-medium text-primary tabular-nums">{format(r.value)}{r.note && <span className="ml-1.5 font-normal text-tertiary">{r.note}</span>}</span></span>
          <span aria-hidden className="h-1.5 rounded-full bg-secondary"><span className="block h-full rounded-full bg-brand-solid" style={{ width: `${(r.value / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

/** Progress against a goal, with the exact numbers next to it. */
export function Progress({ label, value, goal, note }: { label: string; value: number; goal: number; note?: string }) {
  const p = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="flex justify-between gap-3"><span className="text-secondary">{label}</span><span className="font-medium text-primary tabular-nums">{tr("{value} of {goal}", { value, goal })}</span></span>
      <span role="progressbar" aria-label={label} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} className="h-1.5 rounded-full bg-secondary"><span className={cx("block h-full rounded-full", p >= 100 ? "bg-success-solid" : "bg-brand-solid")} style={{ width: `${p}%` }} /></span>
      {note && <span className="text-xs text-tertiary">{note}</span>}
    </div>
  );
}
