import { describe, expect, it } from "vitest";
import { areaFor, canOpen } from "./access";
import { firing, hits, parseRules } from "./alerts";
import { parseCsv, toCsv } from "./csv";
import { fromSheet, sourceOf, toLead } from "./ingest";
import { campaignLink } from "./links";
import { buckets, calls, funnel, needed, payments, profit } from "./metrics";
import { visibleNav } from "./nav";
import { firstSixtyDays, tierFor, verdict } from "./pipeline";
import { sampleBiz } from "./sample";
import { checkPage, sitemapPaths } from "./seo";
import { DEFAULT_GOALS, euroToCents, parseCosts, parseGoals } from "./settings";
import { DAY, isoToMadrid, madridToIso } from "./time";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const b = sampleBiz(NOW);
const seller = { isAdmin: false, areas: ["leads"] as const };

describe("access", () => {
  it("keeps money, keys and unknown pages for admins", () => {
    for (const p of ["/ceo", "/payments", "/team", "/settings", "/integrations", "/agencies", "/something-new"]) expect(canOpen(seller, areaFor(p))).toBe(false);
    expect(canOpen(seller, areaFor("/leads/abc?x=1"))).toBe(true);
    expect(canOpen(seller, areaFor("/pipeline"))).toBe(true);
    expect(canOpen(seller, areaFor("/seo"))).toBe(false);
  });
  it("shows only the menu a person can use", () => {
    expect(visibleNav(seller).map((g) => g.label)).toEqual(["Dashboard", "Sales"]);
    expect(visibleNav({ isAdmin: true, areas: [] })).toHaveLength(7);
  });
});

describe("BANT", () => {
  const base = { need: 2, authority: 2, timeline: 2, budget: 2, client_value_cents: 500_000 } as const;
  const v = (o: object) => verdict({ ...base, ...o }, 300_000).verdict;
  it("sends at 7 or 8, fixes at 5 or 6, stops at 4", () => {
    expect([v({}), v({ budget: 1 }), v({ budget: 0 }), v({ budget: 0, timeline: 1 }), v({ budget: 0, timeline: 0 })]).toEqual(["send", "send", "fix", "fix", "no"]);
  });
  it("stops on no need, no authority or a client worth too little, and waits for blanks", () => {
    expect([v({ need: 0 }), v({ authority: 0 }), v({ client_value_cents: 299_999 }), v({ timeline: null }), v({ client_value_cents: null })]).toEqual(["no", "no", "no", "incomplete", "send"]);
  });
  it("prices the first 60 days like the website", () => {
    expect((["tier_1_growth", "tier_2_core", "tier_3_enterprise"] as const).map(firstSixtyDays)).toEqual([200_000, 300_000, 447_500]);
    expect([tierFor(599_999), tierFor(600_000), tierFor(1_500_000)]).toEqual(["tier_1_growth", "tier_2_core", "tier_3_enterprise"]);
  });
});

describe("numbers", () => {
  it("works back from the goal", () => expect(needed(DEFAULT_GOALS)).toEqual({ won: 1, held: 4, booked: 5, leads: 25 }));
  it("never counts more leads at a later step", () => { const f = funnel(b.leads); expect(f.leads).toBe(84); expect(f.booked >= f.held && f.held >= f.terms && f.terms >= f.won && f.won > 0).toBe(true); });
  it("puts each moment in one bucket", () => expect(buckets(NOW, 4, 1, (from, to) => (to - from) / DAY).every((x) => x.now === 1 && x.before === 1)).toBe(true));
  it("leaves calls without an audit out of the rates", () => { const c = calls(b.leads, NOW); expect(c.audited + c.waiting).toBe(c.past); });
  it("adds portal and typed payments, without free stages", () => {
    const inv = { workspace_id: "w", stage: 1, amount_cents: 30_000, created_at: "2026-12-01T10:00:00Z", paid_at: "2026-12-02T10:00:00Z", waived: false };
    const x = { ...b, clients: [{ id: "w", company: "Acme", stage: "live" as const, start_date: "2026-12-01" }], income: [], invoices: [inv, { ...inv, stage: 2, waived: true }] };
    expect(payments(x)).toHaveLength(1);
    const [m] = profit({ ...x, costs: { ...parseCosts(null), fixed: [{ label: "a", cents: 10_000 }], perClientCents: 5_000 } }, 1);
    expect(m).toMatchObject({ income: 30_000, fees: 838, delivery: 5_000, fixed: 10_000, profit: 14_162 });
  });
  it("reads money typed the Spanish or English way", () => {
    expect(["1.200,50", "1,200.50", "1200", "€3.000", "abc", ""].map(euroToCents)).toEqual([120_050, 120_050, 120_000, 300_000, null, null]);
  });
  it("falls back to safe settings", () => expect(parseGoals({ booked: 900, websiteUrl: "javascript:alert(1)" })).toMatchObject({ booked: 100, websiteUrl: "https://consulsales.com" }));
  it("converts Madrid time in summer and winter", () => {
    expect(madridToIso("2026-07-01T10:00")).toBe("2026-07-01T08:00:00.000Z");
    expect(madridToIso("2026-12-23T10:00")).toBe("2026-12-23T09:00:00.000Z");
    expect(isoToMadrid("2026-12-23T09:00:00.000Z")).toBe("2026-12-23T10:00");
  });
});

describe("alerts", () => {
  it("fires on its number and stays quiet when off", () => {
    expect(hits({ id: "unanswered", on: true, n: 1 }, b).length).toBeGreaterThan(0);
    expect(hits({ id: "unanswered", on: true, n: 168 }, b)).toHaveLength(0);
    expect(firing({ ...b, rules: parseRules(null).map((r) => ({ ...r, on: false })) })).toHaveLength(0);
  });
  it("never shows late payments to a non-admin", () => {
    const late = { ...b, income: [{ id: "x", label: "Acme", kind: "seat" as const, amount_cents: 100, due_on: "2026-12-01", paid_on: null }] };
    const rule = { id: "late_payment" as const, on: true, n: 3 };
    expect(hits(rule, late)).toHaveLength(1);
    expect(hits(rule, { ...late, me: { ...b.me, isAdmin: false } })).toHaveLength(0);
  });
});

describe("leads from the website and the Sheet", () => {
  it("needs an email and cleans links", () => {
    expect(toLead({ firstName: "Ana" })).toBeNull();
    expect(toLead({ email: " ANA@Example.com ", website: "javascript:alert(1)", linkedin: "linkedin.com/in/ana" })).toMatchObject({ email: "ana@example.com", website: null, linkedin: "https://linkedin.com/in/ana" });
  });
  it("gives the same form the same key, so it is stored once", () => {
    const f = { type: "guide", email: "a@b.co", receivedAt: "2026-12-20T10:00:05Z" };
    expect(toLead(f)!.external_key).toBe(toLead({ ...f, receivedAt: "2026-12-20T10:00:40Z" })!.external_key);
  });
  it("reads campaign tags made by the link builder", () => {
    const link = (source: string) => { const u = new URL(campaignLink("https://example.com", { page: "/guides/", source, campaign: "Enero Guía!", content: "" })); return sourceOf("guide", u.pathname + u.search); };
    expect(link("linkedin")).toEqual({ source: "linkedin", campaign: "enero-guia" });
    expect([link("linkedin_ads"), link("google_ads"), link("linkedin_dm"), link("partner")].map((x) => x.source)).toEqual(["ads", "ads", "outbound", "referral"]);
    expect(sourceOf("guide", "/guides/").source).toBe("guides");
  });
  it("reads a Sheet export", () => {
    const rows = fromSheet(parseCsv('Received,Guides,First name,Email,Phone\r\n2026-12-20,"a, b",Lina,lina@example.com,\'+34 600\r\n'));
    expect(rows[0]).toMatchObject({ first_name: "Lina", source: "guides", phone: "+34 600", message: "Guide: a, b" });
    expect(rows[0].answered_at).not.toBeNull();
  });
  it("never exports a live formula", () => expect(toCsv([["=1+1", 'a "b"', -5, null]])).toBe('\uFEFF\'=1+1,"a ""b""",-5,'));
});

describe("SEO", () => {
  it("scores a page and names its problems", () => {
    expect(checkPage("/", 404, "").problems).toEqual(["down"]);
    const good = '<title>A good page title here</title><meta name="description" content="x"><link rel="canonical" href="/"><meta property="og:image" content="/a.png"><h1>Hi</h1><img alt="" src=x>';
    expect(checkPage("/", 200, good)).toMatchObject({ score: 100, problems: [] });
    expect(checkPage("/", 200, good.replace("<h1>Hi</h1>", "<script>'<h1>'</script>")).problems).toEqual(["no_h1"]);
  });
  it("reads only this site's own pages", () => expect(sitemapPaths("<loc>https://a.com/x</loc><loc>https://evil.com/y</loc><loc>https://a.com/fr/x</loc>", "https://a.com")).toEqual(["/x"]));
});

describe("demo data", () => {
  it("holds no real contact details", () => expect(b.leads.every((l) => l.email!.endsWith("@example.com"))).toBe(true));
  it("only wins leads with a tier and a date", () => expect(b.leads.filter((l) => l.stage === "s4").every((l) => l.tier && l.won_at)).toBe(true));
});
