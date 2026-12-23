import { areaFor, canOpen, type Member } from "./access";

export type NavIcon = "home" | "gauge" | "sales" | "clients" | "marketing" | "operations" | "settings";
export interface NavPage { path: string; label: string }
export interface NavGroup { label: string; icon: NavIcon; path?: string; pages?: NavPage[] }

/** Every screen, grouped by what the team does with it. Paths are relative to the dashboard. */
export const NAV: NavGroup[] = [
  { label: "Dashboard", icon: "home", path: "" },
  { label: "CEO board", icon: "gauge", path: "/ceo" },
  { label: "Sales", icon: "sales", pages: [{ path: "/leads", label: "Leads" }, { path: "/pipeline", label: "Pipeline" }, { path: "/analytics", label: "Analytics" }] },
  { label: "Clients", icon: "clients", pages: [{ path: "/clients", label: "All clients" }, { path: "/agencies", label: "Agencies" }] },
  { label: "Marketing", icon: "marketing", pages: [{ path: "/links", label: "Campaign links" }, { path: "/seo", label: "Website SEO" }] },
  { label: "Operations", icon: "operations", pages: [{ path: "/payments", label: "Payments" }, { path: "/activity", label: "Activity" }, { path: "/alerts", label: "Alerts" }] },
  { label: "Settings", icon: "settings", pages: [{ path: "/team", label: "Team" }, { path: "/settings", label: "Goals and rules" }, { path: "/integrations", label: "Integrations" }] },
];
export const visibleNav = (m: Member): NavGroup[] =>
  NAV.map((g) => ({ ...g, pages: g.pages?.filter((p) => canOpen(m, areaFor(p.path))) })).filter((g) => (g.path !== undefined ? canOpen(m, areaFor(g.path)) : g.pages!.length > 0));
export const isHere = (current: string, path: string) => (path === "" ? current === "" : current === path || current.startsWith(`${path}/`));
