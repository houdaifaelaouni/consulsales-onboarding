"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { NativeSelect } from "@/components/base/select/select-native";
import { Tabs } from "@/components/application/tabs/tabs";
import { filterLeads, fullName, groupLeads, isDue, sortLeads } from "@/lib/crm/logic";
import { BOARD_STAGES, type Lead } from "@/lib/crm/types";
import { t } from "@/lib/i18n";
import { LeadBadges } from "./lead-badges";

const CARD = "flex flex-col gap-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary";
const PER_COLUMN = 25;

/** `base` is where leads open. Without it (the demo) cards are not links. */
export function CrmBoard({ leads, today, base, truncated = false }: { leads: Lead[]; today: string; base?: string; truncated?: boolean }) {
  const [text, setText] = useState("");
  const [source, setSource] = useState("all");
  const [view, setView] = useState("board");
  const shown = useMemo(() => filterLeads(leads, { text, source }), [leads, text, source]);
  const groups = useMemo(() => groupLeads(shown), [shown]);

  const card = (l: Lead) => {
    const body = (
      <>
        <div className="min-w-0">
          <h3 className="text-md font-semibold break-words text-primary">{fullName(l)}</h3>
          {(l.company ?? l.email) && <p className="truncate text-sm text-tertiary">{l.company ?? l.email}</p>}
        </div>
        <LeadBadges lead={l} />
        {l.nextAction && <p className={isDue(l, today) ? "text-sm font-medium text-error-primary" : "text-sm text-tertiary"}>{l.nextAction}{l.nextActionOn && ` · ${l.nextActionOn}`}</p>}
      </>
    );
    return base
      ? <Link href={`${base}/${l.id}`} className={`${CARD} transition hover:bg-primary_hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring`}>{body}</Link>
      : <div className={CARD}>{body}</div>;
  };

  return (
    <main className="mx-auto flex max-w-[100rem] flex-col gap-8 px-4 py-8 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-display-sm font-semibold text-primary">{t("crm.title")}</h1>
          <p className="text-md text-tertiary">{t("crm.subtitle")}</p>
        </div>
        {base && <Button href={`${base}/new`} size="md">{t("crm.add")}</Button>}
      </header>
      {truncated && <p role="note" className="rounded-lg bg-secondary p-3 text-sm text-secondary">{t("crm.truncated")}</p>}

      <Tabs selectedKey={view} onSelectionChange={(k) => setView(String(k))}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <Tabs.List type="button-border" size="sm" items={[{ id: "board", label: t("crm.view.board") }, { id: "list", label: t("crm.view.list", "en", { n: shown.length }) }]}>
            {(tab) => <Tabs.Item {...tab} />}
          </Tabs.List>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input size="sm" label={t("crm.search")} value={text} onChange={setText} className="sm:w-64" />
            <NativeSelect selectClassName="w-full min-w-0 truncate pr-9" size="sm" label={t("crm.source")} value={source} onChange={(e) => setSource(e.target.value)} className="sm:w-40"
              options={(["all", "website", "import", "manual"] as const).map((v) => ({ value: v, label: t(`crm.source.${v}`) }))} />
          </div>
        </div>

        <Tabs.Panel id="board" className="pt-6">
          {leads.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-secondary px-4 py-12 text-center">
              <p className="text-md font-semibold text-primary">{t("crm.empty.title")}</p>
              <p className="max-w-md text-sm text-tertiary">{t("crm.empty.body")}</p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
              {BOARD_STAGES.map((s) => (
                <section key={s} aria-labelledby={`crm-${s}`} className="flex min-w-0 flex-col gap-3">
                  <h2 id={`crm-${s}`} className="flex items-center justify-between text-sm font-semibold text-secondary">{t(`crm.stage.${s}`)}<Badge size="sm" color="gray">{groups[s].length}</Badge></h2>
                  {groups[s].length === 0
                    ? <p className="rounded-xl border border-dashed border-secondary px-4 py-6 text-center text-sm text-tertiary">{t("crm.none")}</p>
                    : <ul className="flex flex-col gap-3">{groups[s].slice(0, PER_COLUMN).map((l) => <li key={l.id}>{card(l)}</li>)}</ul>}
                  {groups[s].length > PER_COLUMN && <button type="button" onClick={() => setView("list")} className="text-sm font-medium text-brand-secondary hover:underline">{t("crm.more", "en", { n: groups[s].length - PER_COLUMN })}</button>}
                </section>
              ))}
            </div>
          )}
        </Tabs.Panel>

        <Tabs.Panel id="list" className="pt-6">
          {shown.length === 0 ? <p role="status" className="text-sm text-tertiary">{t("crm.none")}</p> : (
            <ul className="flex flex-col gap-3">
              {sortLeads(shown).map((l) => (
                <li key={l.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9rem] sm:items-center">{card(l)}<Badge size="md" color="gray">{t(`crm.stage.${l.stage}`)}</Badge></li>
              ))}
            </ul>
          )}
        </Tabs.Panel>
      </Tabs>
    </main>
  );
}
