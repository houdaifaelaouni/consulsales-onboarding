import type { SeoRun } from "./load";
/** Made-up results for the public demo screen only. */
export const SAMPLE_RUN: SeoRun = {
  site: "https://example.com", score: 88, previousScore: 81, at: "2026-12-01T09:00:00Z",
  pages: [
    { url: "https://example.com/", status: 200, title: "Example home page with a good title", description: "", words: 900, issues: [{ code: "description_missing" }] },
    { url: "https://example.com/pricing", status: 200, title: "Pricing", description: "What it costs.", words: 640, issues: [{ code: "title_short", detail: "7" }, { code: "description_short", detail: "14" }] },
    { url: "https://example.com/about", status: 200, title: "About the example company and team", description: "Who we are.", words: 420, issues: [] },
  ],
};
