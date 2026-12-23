import type { ComponentType } from "react";
import type { Biz } from "@/lib/biz/types";
import { Analytics, Ceo } from "./ceo";
import { Home } from "./home";
import { Leads, NewLead, Pipeline } from "./leads";
import { ActivityLog, Alerts, Links, Payments, Seo, Settings, Team } from "./office";
import type { Params } from "./ui";

export type ScreenView = ComponentType<{ b: Biz; base: string; params: Params }>;
/** Screens that only need the loaded data. The real dashboard and the demo share them. */
export const SCREENS: Record<string, ScreenView> = {
  "": Home, ceo: Ceo, leads: Leads, "leads/new": NewLead, pipeline: Pipeline, analytics: Analytics, links: Links, seo: Seo, payments: Payments, activity: ActivityLog, alerts: Alerts, team: Team, settings: Settings,
};
export const leadId = (path: string) => /^leads\/([0-9a-f-]{36})$/i.exec(path)?.[1] ?? null;
/** Next hands over arrays when a key repeats; the screens only read the first one. */
export const flat = (q: Record<string, string | string[] | undefined>): Params => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
