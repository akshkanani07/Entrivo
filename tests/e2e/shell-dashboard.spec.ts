import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { isAllowedE2EDatabaseUrl } from "./e2e-safety";
import { loginAsE2ERole, type E2ERole } from "./auth";

const guardedDatabase = isAllowedE2EDatabaseUrl(process.env.E2E_DATABASE_URL);
const roleCases: Array<{
  role: E2ERole;
  expectedLinks: string[];
  hiddenLinks?: string[];
}> = [
  { role: "ADMIN", expectedLinks: ["Dashboard", "Visitors", "Settings"] },
  { role: "RECEPTIONIST", expectedLinks: ["Dashboard", "Visitors", "Deliveries"] },
  { role: "GUARD", expectedLinks: ["Dashboard", "Security gate", "Emergency muster"] },
  {
    role: "EMPLOYEE",
    expectedLinks: ["Dashboard", "Invitations", "Approvals"],
    hiddenLinks: ["Settings", "Organization", "Audit trail"],
  },
];

test.describe("Dashboard shell and home", () => {
  test.skip(
    process.env.E2E !== "1" || !guardedDatabase,
    "Run with E2E=1 and a guarded E2E_DATABASE_URL."
  );

  for (const roleCase of roleCases) {
    test(`${roleCase.role} navigation, themes, and dashboard accessibility`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await loginAsE2ERole(page, roleCase.role);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Mobile primary navigation" })).toBeVisible();

      const mobileNavigation = page.getByRole("navigation", { name: "Mobile primary navigation" });
      expect(await mobileNavigation.getByRole("link").count()).toBeGreaterThan(0);
      await mobileNavigation.getByRole("button", { name: "More" }).click();
      const mobileDrawer = page.getByRole("complementary", { name: "Mobile navigation" });
      await expect(mobileDrawer).toBeVisible();
      for (const label of roleCase.expectedLinks) {
        await expect(mobileDrawer.getByRole("link", { name: label, exact: true })).toBeVisible();
      }
      for (const label of roleCase.hiddenLinks ?? []) {
        await expect(mobileDrawer.getByRole("link", { name: label, exact: true })).toHaveCount(0);
      }
      await page.getByRole("button", { name: "Close menu" }).click();

      await page.setViewportSize({ width: 1440, height: 900 });
      const desktopNavigation = page.getByRole("navigation", { name: "Primary navigation" });
      await expect(desktopNavigation).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Mobile primary navigation" })).toBeHidden();
      for (const label of roleCase.expectedLinks) {
        await expect(desktopNavigation.getByRole("link", { name: label, exact: true })).toBeVisible();
      }
      await page.setViewportSize({ width: 360, height: 800 });

      const themeToggle = page.getByRole("button", { name: /^Color theme:/ });
      await themeToggle.click();
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("light");
      await themeToggle.click();
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");

      for (const theme of ["light", "dark"] as const) {
        await page.evaluate((activeTheme) => {
          document.documentElement.dataset.theme = activeTheme;
        }, theme);
        await expectAxeClean(page);
      }
    });
  }

  test("language menu changes the dashboard label", async ({ page }) => {
    await loginAsE2ERole(page, "ADMIN");
    await page.getByRole("button", { name: "User menu" }).click();
    await page.getByRole("menuitem", { name: "Language" }).click();
    await page.getByRole("dialog", { name: "Language" }).getByRole("button", { name: "ગુજરાતી" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "gu");
    await expect(page.getByRole("heading", { name: /^ફરી સ્વાગત છે,/, level: 1 })).toBeVisible();
  });
});

async function expectAxeClean(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}
