"use client";

import { useState } from "react";
import { campaignLink } from "@/lib/biz/links";
import { tr } from "@/lib/i18n/source";
import { Choice, Field, Submit } from "./ui";

/** Builds a tagged website link as you type. Nothing is sent or saved. */
export function LinkBuilder({ site, pages }: { site: string; pages: Record<string, string> }) {
  const [v, set] = useState({ page: "/", source: "linkedin", campaign: "", content: "" });
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const on = (k: keyof typeof v) => (e: { target: { value: string } }) => { setCopied(null); set({ ...v, [k]: e.target.value }); };
  const link = campaignLink(site, v);
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); try { await navigator.clipboard.writeText(link); setCopied("yes"); } catch { setCopied("no"); } }}>
      <Choice label={tr("Page")} value={v.page} onChange={on("page")} options={pages} />
      <Choice label={tr("Where you will post it")} value={v.source} onChange={on("source")} options={{ linkedin: tr("LinkedIn post"), linkedin_dm: tr("LinkedIn message"), linkedin_ads: tr("LinkedIn ad"), google_ads: tr("Google ad"), email: tr("Email"), partner: tr("Partner") }} />
      <Field label={tr("Campaign")} hint={tr("For example: january guide")} required maxLength={60} value={v.campaign} onChange={on("campaign")} />
      <Field label={tr("Version (optional)")} hint={tr("For example: hook a")} maxLength={60} value={v.content} onChange={on("content")} />
      <output className="rounded-lg bg-secondary p-3 font-mono text-xs break-all text-primary select-all sm:col-span-2">{link}</output>
      <div className="flex items-center gap-3 sm:col-span-2"><Submit>{tr("Copy link")}</Submit><span role="status" className="text-sm text-tertiary">{copied === "yes" ? tr("Copied.") : copied === "no" ? tr("Your browser blocked copying. Select the link and copy it.") : ""}</span></div>
    </form>
  );
}
