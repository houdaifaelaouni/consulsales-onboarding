import { expect, test } from "@playwright/test";

const PAGES = ["", "ceo", "leads", "pipeline", "analytics", "links", "seo", "payments", "activity", "alerts", "team", "settings"];

test("every dashboard screen opens and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const p of PAGES) {
    const r = await page.goto(`/demo/business/${p}`);
    expect(r?.status(), p).toBe(200);
    await expect(page.getByRole("heading", { level: 1 }), p).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), p).toBe(true);
  }
});

test("search finds a lead, and the demo saves nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/business/leads");
  const name = await page.getByRole("row").nth(1).getByRole("link").innerText();
  await page.getByRole("searchbox", { name: "Search leads" }).fill(name);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=/);
  await page.getByRole("link", { name, exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("button", { name: "Save stage" }).click();
  await expect(page.getByText("This is the demo, so nothing was saved.")).toBeVisible();
});

test("the menu shrinks and stays shrunk", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/business");
  await page.getByRole("button", { name: "Shrink menu" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Widen menu" })).toBeVisible();
});

test("the link builder tags a link", async ({ page }) => {
  await page.goto("/demo/business/links");
  await page.getByLabel("Campaign", { exact: false }).first().fill("January Guide");
  await expect(page.locator("output")).toContainText("utm_campaign=january-guide");
});
