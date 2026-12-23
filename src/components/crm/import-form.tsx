"use client";

import { useState, useTransition } from "react";
import { importLeads, type ImportResult } from "@/app/admin/crm/actions";
import { t } from "@/lib/i18n";

/** Server actions accept up to 1 MB. */
const MAX_BYTES = 900_000;

export function ImportForm() {
  const [result, setResult] = useState<ImportResult | { ok: false; reason: "size" } | null>(null);
  const [pending, start] = useTransition();
  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setResult(null);
    if (!file) return;
    if (file.size > MAX_BYTES) { setResult({ ok: false, reason: "size" }); return; }
    start(async () => {
      try { setResult(await importLeads(await file.text())); } catch { setResult({ ok: false, reason: "failed" }); }
    });
  }
  return (
    <section aria-labelledby="import-h" className="flex flex-col gap-4 rounded-xl bg-primary p-5 ring-1 ring-secondary sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="import-h" className="text-md font-semibold text-primary">{t("crm.import.title")}</h2>
        <p className="text-sm text-tertiary">{t("crm.import.body")}</p>
      </div>
      <label className="flex flex-col gap-2 text-sm font-medium text-secondary">{t("crm.import.file")}
        <input type="file" accept=".csv,text/csv" disabled={pending} onChange={pick}
          className="w-full text-sm text-tertiary file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-secondary" />
      </label>
      {pending && <p role="status" className="text-sm text-tertiary">{t("crm.import.working")}</p>}
      {result?.ok && <p role="status" className="rounded-lg bg-secondary p-3 text-sm text-secondary">{t("crm.import.done", "en", { created: result.created, updated: result.updated, skipped: result.skipped })}</p>}
      {result && !result.ok && <p role="alert" className="rounded-lg bg-error-primary p-3 text-sm text-error-primary">{t(`crm.import.error.${result.reason}`)}</p>}
    </section>
  );
}
