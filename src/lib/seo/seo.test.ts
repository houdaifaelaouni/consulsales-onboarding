import { describe, expect, it } from "vitest";
import { auditPage, issueSummary, markDuplicates, pageScore, siteScore } from "./audit";
import { crawl, sitemapUrls, siteOrigin } from "./crawl";

const words = "word ".repeat(250);
const good = (u: string, title = "A clear title for this page here") => `<!doctype html><html lang="en"><head><title>${title}</title>
<meta name="description" content="${`About ${title}. `.repeat(4).slice(0, 120)}"><link rel="canonical" href="${u}"><meta property="og:image" content="/x.png"></head>
<body><h1>Hi > there</h1><img src="a.png" alt=""><script>var a = "<h1>no</h1>"</script>${words}</body></html>`;
const U = "https://site.test/a";
const codes = (html: string, over = {}) => auditPage(U, { status: 200, finalUrl: U, html, ...over }).issues.map((i) => i.code);

describe("page checks", () => {
  it("passes a healthy page and ignores headings inside scripts", () => {
    expect(codes(good(U))).toEqual([]);
    expect(codes(good(U), { finalUrl: `${U}/` })).toEqual([]);
  });
  it("finds what is missing", () => {
    expect(codes("<html><body><img src=x></body></html>").sort()).toEqual(["canonical_missing", "description_missing", "h1_missing", "img_alt", "lang", "og_image", "thin", "title_missing"]);
    expect(codes(good("https://site.test/b"))).toEqual(["canonical_other"]);
    expect(codes(good(U).replace("<head>", '<head><meta name="robots" content="noindex">'))).toEqual(["noindex"]);
  });
  it("scores a broken page zero and reports only that", () => {
    const p = auditPage(U, { status: 404, finalUrl: U, html: "" });
    expect(p.issues).toEqual([{ code: "status", detail: "404" }]);
    expect(pageScore(p)).toBe(0);
    expect(siteScore([p, auditPage(U, { status: 200, finalUrl: U, html: good(U) })])).toBe(50);
  });
  it("marks duplicates and sorts the summary by severity", () => {
    const pages = markDuplicates([U, `${U}2`].map((u) => auditPage(u, { status: 200, finalUrl: u, html: good(u).replace(/<h1>.*?<\/h1>/, "") })));
    expect(issueSummary(pages).map((i) => [i.code, i.pages.length])).toEqual([["h1_missing", 2], ["title_duplicate", 2], ["description_duplicate", 2]]);
  });
});

describe("crawl", () => {
  const map = (o: string) => `<urlset><url><loc>${o}/</loc></url><url><loc>${o}/es/</loc></url><url><loc>https://evil.test/</loc></url></urlset>`;
  it("only reads English pages of the configured https site", () => {
    expect(sitemapUrls(map("https://site.test"), "https://site.test")).toEqual(["https://site.test/"]);
    expect(siteOrigin("http://site.test")).toBeNull();
    expect(siteOrigin(undefined)).toBe("https://consulsales.com");
  });
  const server = (final: string, html: string) => async (u: string) => {
    const r = new Response(u.endsWith("sitemap.xml") ? map(new URL(final).origin) : html);
    Object.defineProperty(r, "url", { value: u.endsWith("sitemap.xml") ? final : u });
    return r;
  };
  it("follows a forward to the www address but not to another site", async () => {
    const r = await crawl("https://site.test", server("https://www.site.test/sitemap.xml", good("https://www.site.test/")));
    expect(r).toMatchObject({ ok: true, site: "https://www.site.test", pages: [{ url: "https://www.site.test/", issues: [] }] });
    expect(await crawl("https://site.test", server("https://evil.test/sitemap.xml", ""))).toEqual({ ok: false, reason: "sitemap" });
  });
  it("says so when the site is down", async () => {
    expect(await crawl("https://site.test", async () => { throw new Error("down"); })).toEqual({ ok: false, reason: "sitemap" });
  });
});
