"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { runSeoCheck, type SeoResult } from "@/app/admin/seo/actions";
import { Button } from "@/components/base/buttons/button";
import { t } from "@/lib/i18n";

export function RunButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<Extract<SeoResult, { ok: false }>["reason"] | null>(null);
  function run() {
    setError(null);
    start(async () => {
      try { const r = await runSeoCheck(); if (r.ok) router.refresh(); else setError(r.reason); } catch { setError("failed"); }
    });
  }
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button onClick={run} isLoading={pending} showTextWhileLoading>{t(pending ? "seo.running" : "seo.run")}</Button>
      {error && <p role="alert" className="max-w-xs text-sm text-error-primary">{t(`seo.error.${error}`)}</p>}
    </div>
  );
}
