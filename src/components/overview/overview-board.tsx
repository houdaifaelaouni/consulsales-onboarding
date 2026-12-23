import Link from "next/link";
import { Badge } from "@/components/base/badges/badges";
import { StatCard } from "@/components/dashboard/stat-card";
import type { Overview, Todo, TodoReason } from "@/lib/overview/logic";
import { t } from "@/lib/i18n";

const COLOR: Record<TodoReason, "error" | "warning" | "gray" | "brand"> = { due: "brand", hot: "error", warm: "warning", new: "gray" };

/** The founder's first screen: who to work on today, then the state of each part of the business. */
export function OverviewBoard({ numbers: n, todo, seoScore, keysMissing, base }: { numbers: Overview; todo: Todo[]; seoScore: number | null; keysMissing: number; base: "/admin" | "/demo" }) {
  const clients = base === "/admin" ? "/admin/clients" : "/demo/admin";
  const card = (href: string, el: React.ReactNode) => (
    <Link href={href} className="rounded-xl transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">{el}</Link>
  );
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 lg:px-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-display-sm font-semibold text-primary">{t("overview.title")}</h1>
        <p className="text-md text-tertiary">{t("overview.subtitle")}</p>
      </header>

      <section aria-labelledby="today" className="flex flex-col gap-4 rounded-xl bg-primary p-5 ring-1 ring-secondary sm:p-6">
        <h2 id="today" className="text-lg font-semibold text-primary">{t("overview.today")}</h2>
        {todo.length === 0 ? <p className="text-sm text-tertiary">{t("overview.today.empty")}</p> : (
          <ul className="flex flex-col divide-y divide-secondary">
            {todo.map((x) => {
              const row = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold break-words text-primary">{x.name}{x.company && <span className="font-normal text-tertiary"> · {x.company}</span>}</span>
                    <span className="block text-sm text-tertiary">{x.action ?? t(`overview.do.${x.reason}`)}</span>
                  </span>
                  <Badge size="sm" color={COLOR[x.reason]}>{t(`overview.reason.${x.reason}`)}</Badge>
                </>
              );
              const cls = "flex items-center gap-3 py-3";
              return <li key={x.id}>{base === "/admin" ? <Link href={`/admin/crm/${x.id}`} className={`${cls} rounded hover:bg-primary_hover focus-visible:outline-2 focus-visible:outline-focus-ring`}>{row}</Link> : <div className={cls}>{row}</div>}</li>;
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="sales" className="flex flex-col gap-4">
        <h2 id="sales" className="text-lg font-semibold text-primary">{t("overview.sales")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {card(`${base}/crm`, <StatCard label={t("overview.new")} value={String(n.newThisWeek)} hint={t("overview.new.hint", "en", { n: n.openLeads })} />)}
          {card(`${base}/crm`, <StatCard label={t("overview.calls")} value={String(n.callsBooked)} hint={t("overview.calls.hint")} />)}
          {card(`${base}/crm`, <StatCard label={t("overview.proposals")} value={String(n.proposalsOut)} hint={t("overview.proposals.hint")} />)}
          {card(`${base}/crm`, <StatCard label={t("overview.won")} value={String(n.wonThisMonth)} hint={t("overview.won.hint")} />)}
        </div>
      </section>

      <section aria-labelledby="rest" className="flex flex-col gap-4">
        <h2 id="rest" className="text-lg font-semibold text-primary">{t("overview.rest")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {card(clients, <StatCard label={t("overview.clients")} value={String(n.activeClients)} hint={n.clientsBlocked ? t("overview.clients.blocked", "en", { n: n.clientsBlocked }) : t("overview.clients.ok")} />)}
          {card(`${base}/seo`, <StatCard label={t("overview.seo")} value={seoScore === null ? "–" : `${seoScore}/100`} hint={t(seoScore === null ? "overview.seo.never" : "overview.seo.hint")} />)}
          {card(`${base}/integrations`, <StatCard label={t("overview.keys")} value={String(keysMissing)} hint={t(keysMissing ? "overview.keys.hint" : "overview.keys.ok")} />)}
        </div>
      </section>
    </main>
  );
}
