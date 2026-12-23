import { createClient } from "@/lib/supabase/server";
import type { PageReport } from "./audit";

export interface SeoRun { site: string; score: number; pages: PageReport[]; at: string; previousScore: number | null }

export async function loadLatestRun(): Promise<SeoRun | null> {
  const db = await createClient();
  const { data, error } = await db.from("seo_run").select("site,score,pages,created_at").order("created_at", { ascending: false }).limit(2);
  if (error) throw new Error("load failed");
  const [run, before] = data ?? [];
  if (!run) return null;
  return { site: run.site, score: run.score, pages: run.pages as PageReport[], at: run.created_at, previousScore: before?.score ?? null };
}

/** Just the score, for the overview. */
export async function loadLatestScore(): Promise<number | null> {
  const db = await createClient();
  const { data, error } = await db.from("seo_run").select("score").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("load failed");
  return data?.score ?? null;
}
