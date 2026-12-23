import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";
import { AlertCircle, CheckCircle, TrendDown01, TrendUp01 } from "@untitledui/icons";
import { Badge } from "@/components/base/badges/badges";
import { ERRORS, OK } from "@/lib/biz/messages";
import { STAGE_INFO, type Verdict } from "@/lib/biz/pipeline";
import type { Stage } from "@/lib/biz/types";
import { tr } from "@/lib/i18n/source";
import { cx } from "@/utils/cx";

export type Params = Record<string, string | undefined>;
const focus = "outline-brand focus-visible:outline-2 focus-visible:outline-offset-2";

export function Page({ title, about, actions, params, back, children }: { title: string; about?: ReactNode; actions?: ReactNode; params?: Params; back?: { href: string; label: string }; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {back && <Link href={back.href} className={cx("mb-2 inline-block text-sm text-tertiary hover:text-primary hover:underline", focus)}>← {back.label}</Link>}
          <h1 className="text-display-xs font-semibold break-words text-primary">{title}</h1>
          {about && <p className="mt-1 max-w-2xl text-sm text-tertiary">{about}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <Flash params={params} />
      {children}
    </main>
  );
}

function Flash({ params }: { params?: Params }) {
  const bad = params?.error ? ERRORS[params.error] : undefined;
  const [added, updated, skipped] = /^\d+-\d+-\d+$/.test(params?.n ?? "") ? params!.n!.split("-") : ["0", "0", "0"];
  const good = !bad && params?.ok && OK[params.ok] ? tr(OK[params.ok], { n: tr("{added} added, {updated} updated, {skipped} skipped", { added, updated, skipped }) }) : undefined;
  if (!bad && !good) return null;
  const Icon = bad ? AlertCircle : CheckCircle;
  return (
    <p role={bad ? "alert" : "status"} className={cx("flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm text-primary ring-1 ring-inset", bad ? "bg-error-primary ring-error_subtle" : "bg-success-primary ring-secondary")}>
      <Icon aria-hidden className={cx("mt-0.5 size-4 shrink-0", bad ? "text-fg-error-primary" : "text-fg-success-primary")} />{bad ? tr(bad) : good}
    </p>
  );
}

export function Card({ title, about, actions, footer, flush, id, className, children }: { title?: string; about?: ReactNode; actions?: ReactNode; footer?: ReactNode; flush?: boolean; id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-label={title} className={cx("flex min-w-0 scroll-mt-20 flex-col overflow-hidden rounded-xl bg-primary ring-1 ring-secondary ring-inset", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0"><h2 className="text-md font-semibold text-primary">{title}</h2>{about && <p className="mt-0.5 text-sm text-tertiary">{about}</p>}</div>
          {actions}
        </div>
      )}
      <div className={cx("flex flex-1 flex-col", flush ? "pt-3" : "p-5")}>{children}</div>
      {footer && <div className="border-t border-secondary px-5 py-3 text-sm">{footer}</div>}
    </section>
  );
}

export function Trend({ value }: { value: number | null }) {
  if (value === null) return null;
  if (value === 0) return <span className="text-sm font-medium text-tertiary">{tr("no change")}</span>;
  const Icon = value >= 0 ? TrendUp01 : TrendDown01;
  return <span className={cx("inline-flex items-center gap-1 text-sm font-medium", value >= 0 ? "text-success-primary" : "text-error-primary")}><Icon aria-hidden className="size-4" />{value > 0 ? "+" : ""}{value}%</span>;
}

export interface Kpi { label: string; value: ReactNode; hint?: ReactNode; trend?: number | null; href?: string }
/** One card split into equal cells: the numbers that matter most on a screen. */
export function Kpis({ items }: { items: Kpi[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border-secondary ring-1 ring-secondary lg:grid-cols-4">
      {items.map((k) => (
        <div key={k.label} className="relative flex flex-col gap-1 bg-primary p-4 md:p-5">
          <dt className="text-sm text-tertiary">{k.href ? <Link href={k.href} className={cx("after:absolute after:inset-0 hover:underline", focus)}>{k.label}</Link> : k.label}</dt>
          <dd className="flex flex-wrap items-baseline gap-x-2 text-display-xs font-semibold text-primary tabular-nums">{k.value}{k.trend !== undefined && <Trend value={k.trend} />}</dd>
          {k.hint && <dd className="text-xs text-tertiary">{k.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** A table that scrolls sideways inside its card on small screens. */
export function Table({ label, head, children, min = 640 }: { label: string; head: string[]; children: ReactNode; min?: number }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cx("overflow-x-auto", focus, "focus-visible:-outline-offset-2")}>
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth: min }}>
        <thead><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-secondary px-5 py-2.5 font-medium whitespace-nowrap text-tertiary">{h}</th>)}</tr></thead>
        <tbody className="[&_tr:last-child>td]:border-b-0 [&_tr:hover]:bg-primary_hover">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ className, ...p }: ComponentProps<"td">) => <td {...p} className={cx("border-b border-secondary px-5 py-3 align-middle text-secondary", className)} />;

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-10 text-center"><p className="text-sm font-semibold text-primary">{title}</p>{children && <p className="max-w-sm text-sm text-tertiary">{children}</p>}{action}</div>
);

const COLORS = { s0: "gray", s1: "blue", s2: "blue", s3: "warning", s4: "success", nurture: "gray", lost: "error" } as const;
export const StageBadge = ({ stage }: { stage: Stage }) => <Badge size="sm" color={COLORS[stage]}>{stage.startsWith("s") ? `${STAGE_INFO[stage].code} · ` : ""}{tr(STAGE_INFO[stage].label)}</Badge>;
export function VerdictBadge({ v, total }: { v: Verdict; total: number | null }) {
  if (v === "incomplete") return null;
  return <Badge size="sm" color={v === "send" ? "success" : v === "fix" ? "warning" : "error"}>{total === null ? "BANT" : `BANT ${total}/8`} · {tr(v === "send" ? "send" : v === "fix" ? "fix first" : "no proposal")}</Badge>;
}

const buttons = {
  primary: "bg-brand-solid text-white hover:bg-brand-solid_hover",
  secondary: "bg-primary text-secondary ring-1 ring-primary ring-inset hover:bg-primary_hover hover:text-primary",
  danger: "text-error-primary hover:bg-error-primary",
};
const button = (kind: keyof typeof buttons, small?: boolean) => cx("inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md font-semibold whitespace-nowrap transition-colors", small ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm", buttons[kind], focus);
export const LinkButton = ({ kind = "secondary", small, ...p }: ComponentProps<typeof Link> & { kind?: keyof typeof buttons; small?: boolean }) => <Link {...p} className={button(kind, small)} />;
export const Submit = ({ kind = "primary", small, ...p }: ComponentProps<"button"> & { kind?: keyof typeof buttons; small?: boolean }) => <button type="submit" {...p} className={button(kind, small)} />;

const control = cx("w-full rounded-md bg-primary px-3 text-md text-primary ring-1 ring-primary ring-inset placeholder:text-placeholder md:text-sm", focus, "focus-visible:-outline-offset-2");
type Labelled = { label: string; hint?: string };
/** Label, control and hint, tied together so a screen reader reads the hint after the name instead of inside it. */
function Wrap({ label, hint, className, children }: Labelled & { className?: string; children: (ids: { id: string; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-secondary">{label}</label>
      {children({ id, "aria-describedby": hint ? `${id}h` : undefined })}
      {hint && <p id={`${id}h`} className="text-xs text-tertiary">{hint}</p>}
    </div>
  );
}
export const Field = ({ label, hint, className, ...p }: ComponentProps<"input"> & Labelled) => <Wrap {...{ label, hint, className }}>{(ids) => <input {...p} {...ids} className={cx(control, "h-10")} />}</Wrap>;
export const Area = ({ label, hint, className, ...p }: ComponentProps<"textarea"> & Labelled) => <Wrap {...{ label, hint, className }}>{(ids) => <textarea rows={3} {...p} {...ids} className={cx(control, "py-2")} />}</Wrap>;
export const Choice = ({ label, hint, className, options, blank, ...p }: ComponentProps<"select"> & Labelled & { options: Record<string, string>; blank?: string }) => (
  <Wrap {...{ label, hint, className }}>
    {(ids) => <select {...p} {...ids} className={cx(control, "h-10 truncate")}>{blank !== undefined && <option value="">{blank}</option>}{Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
  </Wrap>
);
export const Tick = ({ label, hint, ...p }: ComponentProps<"input"> & { label: string; hint?: string }) => (
  <label className="flex cursor-pointer items-start gap-2.5 text-sm text-secondary"><input type="checkbox" {...p} className={cx("mt-0.5 size-4 shrink-0 accent-(--color-brand-600)", focus)} /><span>{label}{hint && <span className="block text-xs text-tertiary">{hint}</span>}</span></label>
);

/** Links that look like tabs. The choice lives in the address, so it can be shared and survives a refresh. */
export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; label: string; count?: number; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto border-b border-secondary px-4 md:mx-0 md:px-0">
      <ul className="flex w-max gap-5">
        {tabs.map((x) => (
          <li key={x.href}><Link href={x.href} aria-current={x.on ? "page" : undefined} className={cx("-mb-px flex items-center gap-1.5 border-b-2 pt-1 pb-2.5 text-sm font-semibold whitespace-nowrap", x.on ? "border-brand text-brand-secondary" : "border-transparent text-tertiary hover:text-primary", focus)}>
            {x.label}{x.count !== undefined && <span className="rounded-full bg-secondary px-1.5 text-xs font-medium text-tertiary tabular-nums">{x.count}</span>}
          </Link></li>
        ))}
      </ul>
    </nav>
  );
}

/** Tells the admin which SQL file to run, the one time the database is behind the code. */
export function SqlNotice() {
  return (
    <div role="alert" className="rounded-xl bg-warning-primary p-5 text-sm text-secondary ring-1 ring-secondary ring-inset">
      <p className="font-semibold text-primary">{tr("One step left: run a SQL file in Supabase")}</p>
      <p className="mt-1">{tr("Open Supabase, then SQL Editor. Paste the file below from the repository and press Run. Your clients and payments are not touched.")}</p>
      <code className="mt-2 block overflow-x-auto font-mono text-xs text-primary">supabase/migrations/20261224000100_business.sql</code>
    </div>
  );
}
