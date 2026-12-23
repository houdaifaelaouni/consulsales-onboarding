"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addNote } from "@/app/admin/crm/actions";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";
import { isStage, type Activity } from "@/lib/crm/types";
import { t } from "@/lib/i18n";

const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }).format(new Date(iso));
const stageText = (body: string) => body.split(" > ").map((s) => (isStage(s) ? t(`crm.stage.${s}`) : s)).join(" → ");

export function LeadHistory({ id, activity }: { id: string; activity: Activity[] }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  function submit() {
    setFailed(false);
    start(async () => {
      const r = await addNote(id, note).catch(() => ({ ok: false }));
      if (!r.ok) { setFailed(true); return; }
      setNote(""); router.refresh();
    });
  }
  return (
    <section aria-labelledby="lead-history" className="flex min-w-0 flex-col gap-4 rounded-xl bg-primary p-5 ring-1 ring-secondary sm:p-6">
      <h2 id="lead-history" className="text-md font-semibold text-primary">{t("crm.history")}</h2>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-3">
        <TextArea label={t("crm.note")} rows={3} value={note} onChange={setNote} />
        {failed && <p role="alert" className="text-sm text-error-primary">{t("crm.error.failed")}</p>}
        <div><Button type="submit" size="sm" color="secondary" isDisabled={pending || !note.trim()}>{t("crm.note.add")}</Button></div>
      </form>
      {activity.length === 0 ? <p className="text-sm text-tertiary">{t("crm.history.empty")}</p> : (
        <ol className="flex flex-col divide-y divide-secondary">
          {activity.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 py-3">
              <p className="text-sm font-medium text-secondary">{t(`crm.kind.${a.kind}`)}{a.kind === "stage" && `: ${stageText(a.body)}`}</p>
              {a.kind !== "stage" && a.body && <p className="text-sm break-words whitespace-pre-wrap text-tertiary">{a.body}</p>}
              <p className="text-xs text-tertiary">{when(a.at)}{a.actor && ` · ${a.actor}`}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
