export interface PageCheck { path: string; title: string; score: number; problems: string[] }
export interface SeoReport { at: string; site: string; score: number; pages: PageCheck[] }

export const PROBLEMS: Record<string, { label: string; fix: string; weight: number }> = {
  down: { label: "Page does not open", fix: "Repair the page or remove it from the sitemap.", weight: 100 },
  noindex: { label: "Hidden from Google", fix: "Remove the noindex tag if people should find this page.", weight: 50 },
  no_title: { label: "No title", fix: "Write a title of 30 to 60 characters that says what the page offers.", weight: 25 },
  no_h1: { label: "No main heading", fix: "Add one main heading (h1).", weight: 15 },
  no_description: { label: "No description", fix: "Write 70 to 160 characters that make someone click.", weight: 15 },
  many_h1: { label: "More than one main heading", fix: "Keep one h1 and turn the others into h2.", weight: 5 },
  no_canonical: { label: "No canonical link", fix: "Add a canonical link so copies do not compete.", weight: 5 },
  no_image: { label: "No sharing image", fix: "Add an og:image so links look good on LinkedIn.", weight: 5 },
  alt: { label: "Pictures without a description", fix: "Add alt text that says what each picture shows.", weight: 5 },
  long_title: { label: "Title is cut off in Google", fix: "Shorten it to about 60 characters.", weight: 4 },
  long_description: { label: "Description is cut off in Google", fix: "Shorten it to about 160 characters.", weight: 2 },
};

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&middot;/g, "·").replace(/\s+/g, " ").trim();
const attr = (tag: string, name: string) => decode(tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"))?.slice(2).find((x) => x !== undefined) ?? "");

export function checkPage(path: string, status: number, html: string): PageCheck {
  if (status !== 200) return { path, title: "", score: 0, problems: ["down"] };
  const src = html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1>/gi, "");
  const metas = src.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (key: string) => { const m = metas.find((x) => (attr(x, "name") || attr(x, "property")).toLowerCase() === key); return m ? attr(m, "content") : ""; };
  const title = decode(src.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = meta("description"), h1 = (src.match(/<h1\b/gi) ?? []).length;
  const problems = Object.entries({
    noindex: /noindex/i.test(meta("robots")), no_title: !title, no_h1: h1 === 0, no_description: !description, many_h1: h1 > 1,
    no_canonical: !(src.match(/<link\b[^>]*>/gi) ?? []).some((l) => /canonical/i.test(attr(l, "rel"))), no_image: !meta("og:image"),
    alt: (src.match(/<img\b[^>]*>/gi) ?? []).some((i) => !/\salt(\s|=|>|\/)/i.test(i)), long_title: title.length > 65, long_description: description.length > 170,
  }).filter(([, bad]) => bad).map(([k]) => k);
  return { path, title, problems, score: Math.max(0, 100 - problems.reduce((n, p) => n + PROBLEMS[p].weight, 0)) };
}

export function report(site: string, at: string, pages: PageCheck[]): SeoReport {
  return { at, site, pages: [...pages].sort((a, b) => a.score - b.score), score: pages.length ? Math.round(pages.reduce((n, p) => n + p.score, 0) / pages.length) : 0 };
}
export function problemList(r: SeoReport) {
  return Object.entries(PROBLEMS).map(([key, p]) => ({ key, ...p, paths: r.pages.filter((x) => x.problems.includes(key)).map((x) => x.path) }))
    .filter((p) => p.paths.length).sort((a, b) => b.weight - a.weight || b.paths.length - a.paths.length);
}

/** Pages from the sitemap, on the same site only, without the translated copies. */
export function sitemapPaths(xml: string, site: string, max = 60): string[] {
  const paths = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].flatMap((m) => { try { const u = new URL(decode(m[1])); return u.host.replace(/^www\./, "") === new URL(site).host.replace(/^www\./, "") ? [u.pathname] : []; } catch { return []; } });
  return [...new Set(paths)].filter((p) => !/^\/(es|fr|de|zh|pt-br|pt)(\/|$)/.test(p)).slice(0, max);
}

export async function checkSite(site: string, get: typeof fetch = fetch): Promise<SeoReport | null> {
  const load = (path: string) => get(new URL(path, site), { signal: AbortSignal.timeout(10_000), cache: "no-store", headers: { "user-agent": "SiteCheck/1.0" } });
  const map = await load("/sitemap.xml").catch(() => null);
  const paths = map?.ok ? sitemapPaths(await map.text(), site) : [];
  if (!paths.length) return null;
  const pages: PageCheck[] = [];
  const queue = [...paths];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      try { const r = await load(p); pages.push(checkPage(p, r.status, (await r.text()).slice(0, 1_000_000))); } catch { pages.push(checkPage(p, 0, "")); }
    }
  }));
  return report(site, new Date().toISOString(), pages);
}
