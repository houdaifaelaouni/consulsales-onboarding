"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteLead, saveLead, type SaveReason } from "@/app/admin/crm/actions";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { NativeSelect } from "@/components/base/select/select-native";
import { judge, LETTERS, type Letter, type Score } from "@/lib/crm/bant";
import { parseValue, type LeadForm } from "@/lib/crm/form";
import { tierForValue } from "@/lib/crm/logic";
import { STAGES, TIERS, type Stage } from "@/lib/crm/types";
import { t } from "@/lib/i18n";

const PANEL = "flex flex-col gap-4 rounded-xl bg-primary p-5 ring-1 ring-secondary sm:p-6";
const VERDICT_STYLE = { send_proposal: "text-success-primary", fix_weak: "text-warning-primary", no_proposal: "text-error-primary", incomplete: "text-secondary" } as const;

/** Adds a lead (id null) or edits one: contact, stage, next action and the BANT scores from the call. */
export function LeadEditor({ id, initial }: { id: string | null; initial: LeadForm }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [error, setError] = useState<SaveReason | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof LeadForm>(k: K, v: LeadForm[K]) => { setSaved(false); setF((x) => ({ ...x, [k]: v })); };
  const field = (k: "firstName" | "lastName" | "email" | "phone" | "company" | "website" | "linkedin" | "revenue" | "nextAction", type = "text") =>
    <Input label={t(`crm.field.${k}`)} type={type} value={f[k]} onChange={(v) => set(k, v)} isRequired={k === "firstName"} />;

  const value = parseValue(f.clientValue) ?? null;
  const result = judge(f.bant, value);
  const suggested = tierForValue(value);

  function save() {
    setError(null); setSaved(false);
    start(async () => {
      try {
        const r = await saveLead(id, f);
        if (!r.ok) { setError(r.reason); return; }
        if (id) { setSaved(true); router.refresh(); } else router.push(`/admin/crm/${r.id}`);
      } catch { setError("failed"); }
    });
  }
  function remove() {
    if (!id) return;
    start(async () => {
      try {
        await deleteLead(id); // On success the server redirects to the board, which arrives here as a throw.
        setError("failed");
      } catch (e) { unstable_rethrow(e); setError("failed"); }
    });
  }

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }} className="flex min-w-0 flex-col gap-6">
      <section className={PANEL} aria-labelledby="lead-next">
        <h2 id="lead-next" className="text-md font-semibold text-primary">{t("crm.section.next")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <NativeSelect selectClassName="w-full min-w-0 truncate pr-9" label={t("crm.field.stage")} value={f.stage} onChange={(e) => set("stage", e.target.value as Stage)} options={STAGES.map((s) => ({ value: s, label: t(`crm.stage.${s}`) }))} />
          <Input label={t("crm.field.nextActionOn")} type="date" value={f.nextActionOn} onChange={(v) => set("nextActionOn", v)} />
        </div>
        {field("nextAction")}
      </section>

      <section className={PANEL} aria-labelledby="lead-bant">
        <div className="flex flex-col gap-1">
          <h2 id="lead-bant" className="text-md font-semibold text-primary">{t("crm.section.bant")}</h2>
          <p className="text-sm text-tertiary">{t("crm.bant.help")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {LETTERS.map((l: Letter) => (
            <NativeSelect selectClassName="w-full min-w-0 truncate pr-9" key={l} label={t(`crm.bant.${l}`)} value={f.bant[l] === null ? "" : String(f.bant[l])}
              onChange={(e) => set("bant", { ...f.bant, [l]: e.target.value === "" ? null : (Number(e.target.value) as Score) })}
              options={[{ value: "", label: t("crm.bant.blank") }, ...([0, 1, 2] as const).map((n) => ({ value: String(n), label: `${n} · ${t(`crm.bant.${l}.${n}`)}` }))]} />
          ))}
          <Input label={t("crm.field.clientValue")} inputMode="numeric" value={f.clientValue} onChange={(v) => set("clientValue", v)} />
          <NativeSelect selectClassName="w-full min-w-0 truncate pr-9" label={t("crm.field.tier")} value={f.tier} onChange={(e) => set("tier", e.target.value)}
            hint={suggested && suggested !== f.tier ? t("crm.tier.suggested", "en", { tier: t(`crm.tier.${suggested}`) }) : undefined}
            options={[{ value: "", label: t("crm.tier.none") }, ...TIERS.map((x) => ({ value: x, label: t(`crm.tier.${x}`) }))]} />
        </div>
        <p role="status" className="rounded-lg bg-secondary p-3 text-sm text-secondary">
          <strong className={VERDICT_STYLE[result.verdict]}>{t("crm.bant.total", "en", { total: result.total })} · {t(`crm.verdict.${result.verdict}`)}.</strong>{" "}
          {t(`crm.verdict.${result.verdict}.help`, "en", { fix: result.weakest ? t(`crm.fix.${result.weakest}`) : "" })}
        </p>
        {(result.verdict !== "send_proposal" || f.overrideReason) && (
          <Input label={t("crm.field.overrideReason")} hint={t("crm.override.hint")} value={f.overrideReason} onChange={(v) => set("overrideReason", v)} />
        )}
      </section>

      <section className={PANEL} aria-labelledby="lead-contact">
        <h2 id="lead-contact" className="text-md font-semibold text-primary">{t("crm.section.contact")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("firstName")}{field("lastName")}{field("email", "email")}{field("phone", "tel")}{field("company")}{field("revenue")}{field("website")}{field("linkedin")}
        </div>
      </section>

      {error && <p role="alert" className="rounded-lg bg-error-primary p-3 text-sm text-error-primary">{t(`crm.error.${error}`)}</p>}
      {saved && <p role="status" className="rounded-lg bg-secondary p-3 text-sm text-secondary">{t("crm.saved")}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" isDisabled={pending}>{t(id ? "crm.save" : "crm.create")}</Button>
        {id && (confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-secondary">{t("crm.delete.sure")}</span>
            <Button color="secondary" size="sm" onClick={() => setConfirming(false)}>{t("crm.delete.no")}</Button>
            <Button color="primary-destructive" size="sm" isDisabled={pending} onClick={remove}>{t("crm.delete.yes")}</Button>
          </div>
        ) : <Button color="tertiary-destructive" size="sm" onClick={() => setConfirming(true)}>{t("crm.delete")}</Button>)}
      </div>
    </form>
  );
}
