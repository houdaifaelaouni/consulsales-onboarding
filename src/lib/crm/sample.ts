import type { Lead } from "./types";

const base: Omit<Lead, "id" | "firstName" | "createdAt"> = {
  lastName: null, email: null, phone: null, company: null, website: null, linkedin: null, revenue: null, source: "website", form: "onboarding", stage: "new",
  tier: null, clientValue: null, quizScore: null, bant: { need: null, authority: null, timeline: null, budget: null }, overrideReason: null,
  nextAction: null, nextActionOn: null, wonAt: null, updatedAt: "2026-12-01T09:00:00Z",
};
/** Made-up people, for the public demo screens only. Never import this into a live screen. */
export const SAMPLE_LEADS: Lead[] = [
  { ...base, id: "s1", firstName: "Marta", lastName: "Sample", company: "Example Studio", email: "marta@example.com", quizScore: 86, tier: "tier_2_core", createdAt: "2026-12-01T09:00:00Z" },
  { ...base, id: "s2", firstName: "Tom", lastName: "Sample", company: "Demo Consulting", email: "tom@example.com", quizScore: 61, tier: "tier_1_growth", createdAt: "2026-11-30T15:00:00Z" },
  { ...base, id: "s3", firstName: "Lea", lastName: "Sample", company: "Placeholder Agency", email: "lea@example.com", form: "guide", stage: "contacted", nextAction: "Ask which opener they tried", nextActionOn: "2026-12-01", createdAt: "2026-11-28T10:00:00Z" },
  { ...base, id: "s4", firstName: "Omar", lastName: "Sample", company: "Fictional Partners", email: "omar@example.com", stage: "call_booked", quizScore: 78, tier: "tier_2_core", clientValue: 9000, nextAction: "Run the 45-minute call", nextActionOn: "2026-12-02", createdAt: "2026-11-27T10:00:00Z" },
  { ...base, id: "s5", firstName: "Ines", lastName: "Sample", company: "Mock Growth", email: "ines@example.com", stage: "call_held", quizScore: 72, clientValue: 12000, tier: "tier_2_core", bant: { need: 2, authority: 1, timeline: 2, budget: 1 }, createdAt: "2026-11-20T10:00:00Z" },
  { ...base, id: "s6", firstName: "Paul", lastName: "Sample", company: "Test Advisory", source: "manual", form: null, stage: "proposal", clientValue: 18000, tier: "tier_3_enterprise", bant: { need: 2, authority: 2, timeline: 2, budget: 2 }, createdAt: "2026-11-18T10:00:00Z" },
];
