/**
 * Who opens which part of the dashboard. An admin sees everything. Every other member has a list of areas that the
 * admin ticks on the Team page. Pages check it on the server, and the database checks it again (has_area).
 */
export const AREAS = [
  { key: "leads", label: "Leads and pipeline", hint: "Contact details, calls and stages" },
  { key: "analytics", label: "Analytics", hint: "Funnel, sources and conversion" },
  { key: "clients", label: "Clients", hint: "Only the clients they are assigned to" },
  { key: "links", label: "Campaign links", hint: "Links that show which ad or post works" },
  { key: "seo", label: "Website SEO", hint: "Check the website and see what to fix" },
  { key: "activity", label: "Activity", hint: "Who changed what" },
  { key: "alerts", label: "Alerts", hint: "What the dashboard warns about" },
] as const;
export type Area = (typeof AREAS)[number]["key"];

export const JOBS: { key: string; label: string; areas: Area[] }[] = [
  { key: "bdr", label: "BDR (finds and books)", areas: ["leads", "links"] },
  { key: "ae", label: "AE (runs calls and closes)", areas: ["leads", "analytics", "alerts"] },
  { key: "delivery", label: "Delivery (runs client work)", areas: ["clients"] },
  { key: "marketing", label: "Marketing (ads and website)", areas: ["analytics", "links", "seo"] },
  { key: "custom", label: "Custom", areas: [] },
];

/** Money, keys and who has access: admin only. */
export const ADMIN_PAGES = ["ceo", "payments", "agencies", "integrations", "team", "settings"];

export interface Member { isAdmin: boolean; areas: readonly Area[] }
export const isArea = (v: unknown): v is Area => AREAS.some((a) => a.key === v);
export const canOpen = (m: Member, area: Area | "admin" | null) => area === null || m.isAdmin || (area !== "admin" && m.areas.includes(area));

/** The area that guards a path, given relative to the dashboard ("/leads/123" -> "leads"). Unknown pages are admin only. */
export function areaFor(path: string): Area | "admin" | null {
  const seg = path.split(/[/?#]/).filter(Boolean)[0];
  if (!seg) return null;
  if (seg === "pipeline") return "leads";
  return isArea(seg) ? seg : "admin";
}
