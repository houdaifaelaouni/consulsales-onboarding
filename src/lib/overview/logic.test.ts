import { describe, expect, it } from "vitest";
import { SAMPLE_LEADS } from "@/lib/crm/sample";
import { summarize, todayList } from "./logic";

const now = new Date("2026-12-02T09:00:00Z");

describe("overview", () => {
  it("counts from real leads", () => {
    const won = { ...SAMPLE_LEADS[0], id: "w", stage: "won" as const, wonAt: "2026-12-01T10:00:00Z", createdAt: "2026-10-01T10:00:00Z" };
    const old = { ...won, id: "o", wonAt: "2026-11-01T10:00:00Z" };
    expect(summarize([...SAMPLE_LEADS, won, old], [], now)).toEqual({ newThisWeek: 4, openLeads: 6, callsBooked: 1, proposalsOut: 1, wonThisMonth: 1, activeClients: 0, clientsBlocked: 0 });
  });
  it("puts due steps first, then the hottest new leads, and leaves nurture and newsletter out", () => {
    const quiet = [{ ...SAMPLE_LEADS[0], id: "n", quizScore: 20 }, { ...SAMPLE_LEADS[0], id: "l", quizScore: null, form: "newsletter" }];
    expect(todayList([...SAMPLE_LEADS, ...quiet], "2026-12-02").map((x) => [x.id, x.reason])).toEqual([["s3", "due"], ["s4", "due"], ["s1", "hot"], ["s2", "warm"]]);
  });
});
