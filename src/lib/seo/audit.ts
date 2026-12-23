/** Checks one page's HTML for the basics search engines read. Pure: no network. */
export type IssueCode =
  | "status" | "redirect" | "noindex" | "title_missing" | "title_long" | "title_short" | "title_duplicate" | "description_missing" | "description_long"
  | "description_short" | "description_duplicate" | "h1_missing" | "h1_many" | "canonical_missing" | "canonical_other" | "og_image" | "img_alt" | "thin" | "lang";
export type Severity = "high" | "medium" | "low";
export interface Issue { code: IssueCode; detail?: string }
export interface PageReport { url: string; status: number; title: string; description: string; words: number; issues: Issue[] }

export const SEVERITY: Record<IssueCode, Severity> = {
  status: "high", noindex: "high", title_missing: "high", h1_missing: "high", canonical_other: "high",
  redirect: "medium", title_duplicate: "medium", description_missing: "medium", description_duplicate: "medium", canonical_missing: "medium", thin: "medium", lang: "medium",
  title_long: "low", title_short: "low", description_long: "low", description_short: "low", h1_many: "low", og_image: "low", img_alt: "low",
};
const COST: Record<Severity, number> = { high: 30, medium: 10, low: 4 };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTITIES[e]).replace(/\s+/g, " ").trim();

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gi)) out[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4] ?? "";
  return out;
}
const tags = (html: string, name: string) => [...html.matchAll(new RegExp(`<${name}\\b((?:"[^"]*"|'[^']*'|[^>"'])*)>`, "gi"))].map((m) => attrs(m[1]));
const samePage = (a: string, b: string) => a.replace(/#.*$/, "").replace(/\/$/, "") === b.replace(/#.*$/, "").replace(/\/$/, "");

export function auditPage(url: string, res: { status: number; finalUrl: string; html: string }): PageReport {
  const issues: Issue[] = [];
  const add = (code: IssueCode, detail?: string) => issues.push(detail === undefined ? { code } : { code, detail });
  if (res.status !== 200) return { url, status: res.status, title: "", description: "", words: 0, issues: [{ code: "status", detail: String(res.status || "no answer") }] };

  const html = res.html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ");
  const metas = tags(html, "meta");
  const meta = (k: string) => decode(metas.find((m) => (m.name ?? m.property ?? "").toLowerCase() === k)?.content ?? "");
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = meta("description");
  const body = decode((html.match(/<body[\s\S]*$/i)?.[0] ?? html).replace(/<[^>]+>/g, " "));
  const words = body.split(" ").filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

  if (!samePage(res.finalUrl, url)) add("redirect", res.finalUrl);
  if (/noindex/i.test(meta("robots"))) add("noindex");
  if (!title) add("title_missing"); else if (title.length > 60) add("title_long", String(title.length)); else if (title.length < 20) add("title_short", String(title.length));
  if (!description) add("description_missing"); else if (description.length > 160) add("description_long", String(description.length)); else if (description.length < 70) add("description_short", String(description.length));
  const h1 = tags(html, "h1").length;
  if (h1 === 0) add("h1_missing"); else if (h1 > 1) add("h1_many", String(h1));
  const canonical = tags(html, "link").find((l) => l.rel?.toLowerCase() === "canonical")?.href;
  if (!canonical) add("canonical_missing"); else if (!URL.canParse(canonical, url) || !samePage(new URL(canonical, url).toString(), res.finalUrl)) add("canonical_other", canonical);
  if (!meta("og:image")) add("og_image");
  if (!tags(html, "html")[0]?.lang) add("lang");
  const noAlt = tags(html, "img").filter((i) => i.alt === undefined && i["aria-hidden"] !== "true").length;
  if (noAlt) add("img_alt", String(noAlt));
  if (words < 200) add("thin", String(words));
  return { url, status: res.status, title, description, words, issues };
}

/** Adds the checks that need the whole site: two pages with the same title or description. */
export function markDuplicates(pages: PageReport[]): PageReport[] {
  const count = (k: "title" | "description") => pages.reduce((m, p) => (p[k] ? m.set(p[k], (m.get(p[k]) ?? 0) + 1) : m), new Map<string, number>());
  const titles = count("title"), descriptions = count("description");
  return pages.map((p) => ({
    ...p,
    issues: [...p.issues, ...((titles.get(p.title) ?? 0) > 1 ? [{ code: "title_duplicate" as const }] : []), ...((descriptions.get(p.description) ?? 0) > 1 ? [{ code: "description_duplicate" as const }] : [])],
  }));
}

export function pageScore(p: PageReport): number {
  if (p.status !== 200) return 0;
  return Math.max(0, 100 - p.issues.reduce((n, i) => n + COST[SEVERITY[i.code]], 0));
}
export function siteScore(pages: PageReport[]): number {
  return pages.length ? Math.round(pages.reduce((n, p) => n + pageScore(p), 0) / pages.length) : 0;
}

/** Issues grouped across the site, worst first, then the most widespread. */
export function issueSummary(pages: PageReport[]): Array<{ code: IssueCode; severity: Severity; pages: PageReport[] }> {
  const by = new Map<IssueCode, PageReport[]>();
  for (const p of pages) for (const i of p.issues) by.set(i.code, [...(by.get(i.code) ?? []), p]);
  const rank: Severity[] = ["high", "medium", "low"];
  return [...by].map(([code, list]) => ({ code, severity: SEVERITY[code], pages: list }))
    .sort((a, b) => rank.indexOf(a.severity) - rank.indexOf(b.severity) || b.pages.length - a.pages.length);
}
