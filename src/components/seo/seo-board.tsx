import { Badge } from "@/components/base/badges/badges";
import { StatCard } from "@/components/dashboard/stat-card";
import { issueSummary, pageScore, type Severity } from "@/lib/seo/audit";
import type { SeoRun } from "@/lib/seo/load";
import { t } from "@/lib/i18n";
import { RunButton } from "./run-button";

const COLOR: Record<Severity, "error" | "warning" | "gray"> = { high: "error", medium: "warning", low: "gray" };
const path = (u: string) => new URL(u).pathname;
const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }).format(new Date(iso));
const LINK = "break-all rounded text-brand-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export function SeoBoard({ run, canRun = false }: { run: SeoRun | null; canRun?: boolean }) {
  const issues = run ? issueSummary(run.pages) : [];
  const change = run && run.previousScore !== null ? run.score - run.previousScore : null;
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-display-sm font-semibold text-primary">{t("seo.title")}</h1>
          <p className="max-w-2xl text-md text-tertiary">{t("seo.subtitle")}</p>
        </div>
        {canRun && <RunButton />}
      </header>

      {!run ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-secondary px-4 py-12 text-center">
          <p className="text-md font-semibold text-primary">{t("seo.empty.title")}</p>
          <p className="max-w-md text-sm text-tertiary">{t("seo.empty.body")}</p>
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-3" aria-label={t("seo.title")}>
            <StatCard label={t("seo.score")} value={`${run.score}/100`} progress={{ value: run.score, max: 100 }}
              hint={change === null ? undefined : change === 0 ? t("seo.score.same") : t(change > 0 ? "seo.score.up" : "seo.score.down", "en", { n: Math.abs(change) })} />
            <StatCard label={t("seo.pages")} value={String(run.pages.length)} hint={new URL(run.site).hostname} />
            <StatCard label={t("seo.urgent")} value={String(issues.filter((i) => i.severity === "high").reduce((n, i) => n + i.pages.length, 0))} hint={t("seo.checked", "en", { when: when(run.at) })} />
          </section>

          <section aria-labelledby="fix" className="flex flex-col gap-4">
            <h2 id="fix" className="text-lg font-semibold text-primary">{t("seo.fix")}</h2>
            {issues.length === 0 ? <p className="text-sm text-tertiary">{t("seo.fix.none")}</p> : (
              <ul className="flex flex-col gap-3">
                {issues.map((i) => (
                  <li key={i.code} className="rounded-xl bg-primary ring-1 ring-secondary">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-center gap-3 rounded-xl p-4 focus-visible:outline-2 focus-visible:outline-focus-ring">
                        <Badge size="sm" color={COLOR[i.severity]}>{t(`seo.severity.${i.severity}`)}</Badge>
                        <span className="min-w-0 flex-1 text-sm font-semibold text-primary">{t(`seo.issue.${i.code}`)}</span>
                        <span className="text-sm text-tertiary">{t(i.pages.length === 1 ? "seo.onPage" : "seo.onPages", "en", { n: i.pages.length })}</span>
                      </summary>
                      <div className="flex flex-col gap-3 px-4 pb-4 text-sm">
                        <p className="text-tertiary">{t(`seo.issue.${i.code}.fix`)}</p>
                        <ul className="flex flex-col gap-1">
                          {i.pages.map((p) => {
                            const d = p.issues.find((x) => x.code === i.code)?.detail;
                            return <li key={p.url}><a href={p.url} target="_blank" rel="noreferrer" className={LINK}>{path(p.url)}</a>{d && <span className="break-all text-tertiary"> ({d})</span>}</li>;
                          })}
                        </ul>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="all" className="flex flex-col gap-4">
            <h2 id="all" className="text-lg font-semibold text-primary">{t("seo.all")}</h2>
            <ul className="divide-y divide-secondary overflow-hidden rounded-xl bg-primary ring-1 ring-secondary">
              {[...run.pages].sort((a, b) => pageScore(a) - pageScore(b)).map((p) => (
                <li key={p.url} className="flex items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <a href={p.url} target="_blank" rel="noreferrer" className={`text-sm font-medium ${LINK}`}>{path(p.url)}</a>
                    <p className="truncate text-sm text-tertiary">{p.title}</p>
                  </div>
                  <span className="text-sm font-semibold text-primary">{pageScore(p)}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
