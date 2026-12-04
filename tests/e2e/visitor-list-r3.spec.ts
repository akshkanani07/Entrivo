import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAsE2EAdmin } from "./auth";

const visitorName = "E2E Sample Visitor";

async function openVisitors(page: import("@playwright/test").Page) {
  test.skip(process.env.E2E !== "1", "Run with E2E=1 and a guarded test database.");
  if (!process.env.E2E_VISITOR_ID) throw new Error("E2E visitor was not seeded by Playwright global setup.");
  await loginAsE2EAdmin(page);
  await page.goto("/visitors");
}

test.describe("R3 visitor list", () => {
  test("keeps delete confirmation out of the document until opened and supports cancel", async ({ page }) => {
    await openVisitors(page);
    const visitorRow = page.getByRole("row").filter({ hasText: visitorName });
    await expect(visitorRow).toBeVisible();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page.getByText("Delete visitor", { exact: true })).toHaveCount(0);

    await visitorRow.getByRole("button", { name: `More actions for ${visitorName}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const alert = page.getByRole("alertdialog");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("heading", { name: `${visitorName}?` })).toBeVisible();
    await alert.getByRole("button", { name: "Cancel" }).click();
    await expect(alert).toHaveCount(0);
  });

  test("confirms deletion through the existing visitor API and shows success feedback", async ({ page }) => {
    const visitorId = process.env.E2E_VISITOR_ID;
    if (!visitorId) throw new Error("E2E visitor was not seeded by Playwright global setup.");
    await openVisitors(page);
    await page.route(/\/api\/visitors\?id=/, async (route) => {
      expect(route.request().method()).toBe("DELETE");
      await route.fulfill({ status: 200, body: "" });
    });
    const visitorRow = page.getByRole("row").filter({ hasText: visitorName });
    await visitorRow.getByRole("button", { name: `More actions for ${visitorName}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete visitor" }).click();
    await expect(visitorRow).toHaveCount(0);
    await expect(page.getByText(`Visitor record for ${visitorName} deleted.`)).toBeVisible();
  });

  test("opens quick view from a row and restores focus after Escape", async ({ page }) => {
    await openVisitors(page);
    const visitorRow = page.getByRole("row").filter({ hasText: visitorName });
    await visitorRow.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("heading", { name: visitorName })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(visitorRow).toBeFocused();
  });

  test("persists filters, supports row keyboard navigation, and renders cards at 390px", async ({ page }) => {
    await openVisitors(page);
    const search = page.getByRole("searchbox").first();
    await search.fill(visitorName);
    await expect(page).toHaveURL(/q=E2E\+Sample\+Visitor/);
    await page.reload();
    await expect(page.getByRole("searchbox").first()).toHaveValue(visitorName);

    const firstRow = page.locator("tr[data-row-index='0']");
    await firstRow.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("tr[data-row-index='0']")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("article").filter({ hasText: visitorName }).first()).toBeVisible();
    const pageFitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(pageFitsViewport).toBe(true);
  });

  test("has no axe color-contrast violations on the visitor list", async ({ page }) => {
    await openVisitors(page);
    const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(results.violations).toEqual([]);
  });
});
