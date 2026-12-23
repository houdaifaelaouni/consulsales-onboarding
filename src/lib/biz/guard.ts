import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { landingFor } from "@/lib/auth/access";
import { getViewer } from "@/lib/auth/viewer";
import { createClient } from "@/lib/supabase/server";
import { AREAS, canOpen, isArea, type Area } from "./access";
import type { Biz } from "./types";

/** The signed-in team member with the areas they may open, or null for a client or a stranger. */
export const getMember = cache(async (): Promise<Biz["me"] | null> => {
  const v = await getViewer();
  if (!v) return null;
  // Before the SQL has been run this table is missing: the admin still gets in, and delivery leads keep their clients.
  const { data } = await (await createClient()).from("team_access").select("areas").eq("user_id", v.id).maybeSingle();
  const areas = new Set<Area>(((data?.areas ?? []) as unknown[]).filter(isArea));
  if (landingFor("admin", v) === "ok") areas.add("clients");
  if (!v.isAdmin && areas.size === 0) return null;
  return { id: v.id, name: v.name ?? "", email: v.email, isAdmin: v.isAdmin, areas: v.isAdmin ? AREAS.map((a) => a.key) : [...areas] };
});

/** For pages. Sends people away before anything is loaded. */
export async function requireArea(area: Area | "admin" | null) {
  const me = await getMember();
  if (!me) redirect((await getViewer()) ? "/app" : "/login");
  if (!canOpen(me, area)) redirect("/admin?error=no_access");
  return me;
}

/** For server actions, which anyone can call directly. */
export async function mayDo(area: Area | "admin") {
  const me = await getMember();
  return me && canOpen(me, area) ? me : null;
}
