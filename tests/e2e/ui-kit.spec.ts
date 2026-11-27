import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { isAllowedE2EDatabaseUrl } from "./e2e-safety";

const themes = ["dark", "light"] as const;
const e2eDatabaseIsGuarded = isAllowedE2EDatabaseUrl(
  process.env.E2E_DATABASE_URL
);

test.describe("UI kit accessibility", () => {
  test.skip(
    process.env.E2E !== "1" || !e2eDatabaseIsGuarded,
    "Run with E2E=1 and a guarded E2E_DATABASE_URL."
  );

  for (const theme of themes) {
    test(`style guide has no axe violations in ${theme} theme`, async ({
      page,
    }) => {
      await page.goto("/styleguide");
      await page.evaluate((activeTheme) => {
        document.documentElement.dataset.theme = activeTheme;
      }, theme);
      await expect(
        page.getByRole("heading", { name: "UI style guide", level: 1 })
      ).toBeVisible();

      await expectAxeClean(page);

      await page.getByRole("button", { name: "Open dialog" }).click();
      await expect(
        page.getByRole("dialog", { name: "Confirm action" })
      ).toBeVisible();
      await expectAxeClean(page);
      await page.getByRole("button", { name: "Close" }).click();

      await page.getByRole("button", { name: "Open drawer" }).click();
      await expect(
        page.getByRole("dialog", { name: "Drawer example" })
      ).toBeVisible();
      await expectAxeClean(page);
      await page.getByRole("button", { name: "Close" }).click();

      await page.getByRole("button", { name: "Options" }).click();
      await expect(page.getByRole("menu", { name: "Options" })).toBeVisible();
      await expectAxeClean(page);
    });
  }
});

async function expectAxeClean(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}
