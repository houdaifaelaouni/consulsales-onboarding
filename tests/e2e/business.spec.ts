import { expect, test } from "@playwright/test";

test("overview: says who to work on first and links to each part", async ({ page }) => {
  await page.goto("/demo/business");
  await expect(page.getByRole("heading", { name: "Your business today" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Do these first" })).toBeVisible();
  await expect(page.getByText("Hot lead").first()).toBeVisible();
});

test("crm: search narrows the pipeline, and the list view opens", async ({ page }) => {
  await page.goto("/demo/crm");
  await expect(page.getByRole("heading", { name: "Leads & CRM" })).toBeVisible();
  await page.getByLabel("Search").fill("nobody-by-this-name");
  await expect(page.getByText("No leads here")).not.toHaveCount(0);
  await page.getByLabel("Search").fill("");
  await page.getByText(/^All leads/).click();
  await expect(page.getByRole("tabpanel").getByText("Marta Sample")).toBeVisible();
});

test("seo: shows the score and what to fix", async ({ page }) => {
  await page.goto("/demo/seo");
  await expect(page.getByRole("heading", { name: "Website SEO" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to fix" })).toBeVisible();
});

for (const path of ["/demo/business", "/demo/crm", "/demo/seo"]) {
  test(`${path}: no horizontal scroll at 375px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });
}
