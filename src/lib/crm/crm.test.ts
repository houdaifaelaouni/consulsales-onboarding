import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { judge, MIN_CLIENT_VALUE, type Bant, type Score } from "./bant";
import { leadsFromCsv, parseCsv } from "./csv";
import { EMPTY_FORM, parseValue, toRow } from "./form";
import { normalizeLead } from "./ingest";
import { filterLeads, isDue, priorityOf, tierForValue, todayInSpain } from "./logic";
import { SAMPLE_LEADS } from "./sample";

const b = (need: Score, authority: Score, timeline: Score, budget: Score): Bant => ({ need, authority, timeline, budget });

describe("BANT", () => {
  it("follows the rules agreed for the call", () => {
    expect(judge(b(2, 2, 2, 1), 3000)).toMatchObject({ total: 7, verdict: "send_proposal" });
    expect(judge(b(2, 1, 1, 2), 5000)).toMatchObject({ total: 6, verdict: "fix_weak", weakest: "authority" });
    expect(judge(b(1, 1, 1, 1), 5000).verdict).toBe("no_proposal");
    expect(judge(b(0, 2, 2, 2), 5000).verdict).toBe("no_proposal");
    expect(judge(b(2, 2, 2, 2), MIN_CLIENT_VALUE - 1).verdict).toBe("no_proposal");
  });
  it("treats blank as not asked, not as zero", () => {
    expect(judge(b(2, 2, null, 2), 5000).verdict).toBe("incomplete");
    expect(judge(b(2, 2, 2, 2), null).verdict).toBe("send_proposal");
    expect(judge(b(null, null, null, null), null)).toEqual({ total: 0, verdict: "incomplete", weakest: null });
  });
  it("uses the same minimum client value as the database", () => {
    expect(readFileSync("supabase/migrations/20261223000100_crm.sql", "utf8")).toContain(`$$ select ${MIN_CLIENT_VALUE} $$`);
  });
});

describe("website leads", () => {
  const quiz = { type: "onboarding", firstName: " Ana ", email: "Ana@Example.com", website: "example.com", receivedAt: "2026-12-01T10:00:00.123Z",
    message: "Score: 82/100 (hot) | Tier: tier_2_core | Market: eu_intl\nBusiness: agency", secret: "nope" };
  it("reads the quiz score and tier out of the message", () => {
    expect(normalizeLead(quiz, "website")).toMatchObject({ firstName: "Ana", email: "ana@example.com", website: "https://example.com/", quizScore: 82, tier: "tier_2_core", form: "onboarding" });
    expect(JSON.stringify(normalizeLead(quiz, "website"))).not.toContain("nope");
  });
  it("does not trust a score typed into another form", () => {
    expect(normalizeLead({ ...quiz, type: "demo" }, "website")?.quizScore).toBeNull();
  });
  it("refuses rubbish and never keeps a script link", () => {
    for (const v of [null, "x", [], {}, { email: "no" }]) expect(normalizeLead(v, "website")).toBeNull();
    expect(normalizeLead({ ...quiz, linkedin: "javascript:alert(1)" }, "website")?.linkedin ?? "").not.toMatch(/^javascript/);
  });
  it("gives a delivery and the same sheet row one key", () => {
    const row = leadsFromCsv(`Received,Type,First name,Email,Message\n2026-12-01T10:00:00.123Z,onboarding,Ana,ana@example.com,"${quiz.message}"`);
    expect(row.ok && row.leads[0].externalKey).toBe(normalizeLead(quiz, "website")!.externalKey);
  });
});

describe("sheet import", () => {
  it("reads quotes, line breaks and semicolons", () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",2\r\n')).toEqual([["a", "b"], ['x, "y"\nz', "2"]]);
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("recognises each tab by its columns and undoes the sheet's formula guard", () => {
    const g = leadsFromCsv("Received,Guides,First name,Email,Phone,Status\n2026-12-01,profile-audit,Bo,bo@x.com,'+34 600 000,\n2026-12-01,profile-audit,No,,1,");
    expect(g).toMatchObject({ ok: true, noEmail: 1, leads: [{ form: "guide", phone: "+34 600 000", source: "import" }] });
    expect(leadsFromCsv("Received,Email\n2026-12-01,a@x.com")).toMatchObject({ leads: [{ form: "newsletter", firstName: "a" }] });
  });
  it("explains what is wrong with a file", () => {
    expect(leadsFromCsv("")).toEqual({ ok: false, reason: "empty" });
    expect(leadsFromCsv("a,b\n1,2")).toEqual({ ok: false, reason: "no_email_column" });
  });
});

describe("lead form", () => {
  it("reads euro amounts the way people type them", () => {
    expect([parseValue("8000"), parseValue("8,000"), parseValue("8.000 €"), parseValue("")]).toEqual([8000, 8000, 8000, null]);
    expect(parseValue("eight")).toBeUndefined();
    expect(parseValue("8.5")).toBeUndefined();
  });
  it("checks every field", () => {
    const ok = { ...EMPTY_FORM, firstName: "Ana" };
    expect(toRow(EMPTY_FORM)).toEqual({ ok: false, reason: "name" });
    expect(toRow({ ...ok, email: "nope" })).toEqual({ ok: false, reason: "email" });
    expect(toRow({ ...ok, nextActionOn: "2026-13-40" })).toEqual({ ok: false, reason: "date" });
    expect(toRow({ ...ok, stage: "hacked" as never })).toEqual({ ok: false, reason: "invalid" });
    expect(toRow({ ...ok, linkedin: "linkedin.com/in/ana", email: "A@B.co" })).toMatchObject({ ok: true, row: { linkedin: "https://linkedin.com/in/ana", email: "a@b.co", last_name: null } });
  });
});

describe("lists", () => {
  it("bands scores and client values", () => {
    expect([priorityOf(75), priorityOf(74), priorityOf(49), priorityOf(null)]).toEqual(["hot", "warm", "nurture", null]);
    expect([2999, 3000, 6000, 15000].map(tierForValue)).toEqual([null, "tier_1_growth", "tier_2_core", "tier_3_enterprise"]);
  });
  it("searches and knows what is due", () => {
    expect(filterLeads(SAMPLE_LEADS, { text: "demo cons", source: "all" }).map((l) => l.id)).toEqual(["s2"]);
    expect(filterLeads(SAMPLE_LEADS, { text: "", source: "manual" }).map((l) => l.id)).toEqual(["s6"]);
    expect(SAMPLE_LEADS.filter((l) => isDue(l, "2026-12-01")).map((l) => l.id)).toEqual(["s3"]);
    expect(todayInSpain(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-02");
  });
});
