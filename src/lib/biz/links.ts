const MEDIUM: Record<string, [string, string]> = {
  linkedin: ["linkedin", "social"], linkedin_dm: ["linkedin", "dm"], linkedin_ads: ["linkedin", "paid"], google_ads: ["google", "paid"], email: ["email", "email"], partner: ["partner", "referral"],
};
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A website link with campaign tags, always lower case so the same campaign never shows up twice. */
export function campaignLink(site: string, v: { page: string; source: string; campaign: string; content: string }): string {
  const u = new URL(v.page.startsWith("/") ? v.page : "/", site);
  const [source, medium] = MEDIUM[v.source] ?? ["other", "other"];
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", medium);
  if (slug(v.campaign)) u.searchParams.set("utm_campaign", slug(v.campaign));
  if (slug(v.content)) u.searchParams.set("utm_content", slug(v.content));
  return u.toString();
}
