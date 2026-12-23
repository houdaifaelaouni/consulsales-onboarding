"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth/viewer";
import { siteScore } from "@/lib/seo/audit";
import { crawl } from "@/lib/seo/crawl";
import { createClient } from "@/lib/supabase/server";

export type SeoResult = { ok: true } | { ok: false; reason: "forbidden" | "site" | "sitemap" | "failed" };

/** Reads the live site and saves the result. The address comes from settings, so this cannot be pointed at anything else. */
export async function runSeoCheck(): Promise<SeoResult> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return { ok: false, reason: "forbidden" };
  const r = await crawl(process.env.WEBSITE_URL);
  if (!r.ok) return r;
  const { error } = await (await createClient()).from("seo_run").insert({ site: r.site, score: siteScore(r.pages), pages: r.pages, created_by: viewer.id });
  if (error) return { ok: false, reason: "failed" };
  revalidatePath("/admin", "layout");
  return { ok: true };
}
