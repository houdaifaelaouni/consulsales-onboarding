import { auditPage, markDuplicates, type PageReport } from "./audit";

export const DEFAULT_SITE = "https://consulsales.com";
export const MAX_PAGES = 60;
const PARALLEL = 6;
const TIMEOUT_MS = 8000;
const MAX_HTML = 3_000_000;
const LANG = /^\/(es|fr|de|pt-br|zh)(\/|$)/;

export type CrawlResult = { ok: true; site: string; pages: PageReport[] } | { ok: false; reason: "site" | "sitemap" };
type Fetch = (url: string, init: { signal: AbortSignal; headers: Record<string, string>; cache: "no-store" }) => Promise<Response>;

/** The site to check comes from settings, never from the browser. Https only. */
export function siteOrigin(env: string | undefined): string | null {
  try { const u = new URL(env || DEFAULT_SITE); return u.protocol === "https:" ? u.origin : null; } catch { return null; }
}

/** English pages of this site from its sitemap. Translations share the same templates, so one language is enough. */
export function sitemapUrls(xml: string, origin: string): string[] {
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  return [...new Set(urls)].filter((u) => URL.canParse(u) && new URL(u).origin === origin && !LANG.test(new URL(u).pathname)).slice(0, MAX_PAGES);
}

async function get(fetcher: Fetch, url: string) {
  try {
    const r = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "ConsulSales-SEO-check" }, cache: "no-store" });
    return { status: r.status, finalUrl: r.url || url, html: (await r.text()).slice(0, MAX_HTML) };
  } catch { return { status: 0, finalUrl: url, html: "" }; }
}

export async function crawl(env: string | undefined, fetcher: Fetch = fetch): Promise<CrawlResult> {
  const configured = siteOrigin(env);
  if (!configured) return { ok: false, reason: "site" };
  const map = await get(fetcher, `${configured}/sitemap.xml`);
  // The domain may forward to its www address (or back); the sitemap then lists that one.
  const site = siteOrigin(map.finalUrl) ?? configured;
  const bare = (o: string) => new URL(o).hostname.replace(/^www\./, "");
  if (bare(site) !== bare(configured)) return { ok: false, reason: "sitemap" };
  const urls = map.status === 200 ? [...new Set([...sitemapUrls(map.html, site), ...sitemapUrls(map.html, configured)])].slice(0, MAX_PAGES) : [];
  if (urls.length === 0) return { ok: false, reason: "sitemap" };
  const pages: PageReport[] = new Array(urls.length);
  let next = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (let i = next++; i < urls.length; i = next++) pages[i] = auditPage(urls[i], await get(fetcher, urls[i]));
  }));
  return { ok: true, site, pages: markDuplicates(pages) };
}
