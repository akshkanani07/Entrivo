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
    test(`${roleCase.role} navigation and dashboard accessibility`, async ({ page }) => {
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
      await page.getByRole("button", { name: "User actions" }).click();
      await expect(page.getByRole("menuitem", { name: "Theme" })).toHaveCount(0);
      await expectAxeClean(page);
    });
  }

  test("language menu changes the dashboard label", async ({ page }) => {
    await loginAsE2ERole(page, "ADMIN");
    const languageMenu = page.getByRole("button", { name: "Language" });
    await languageMenu.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.getByRole("menuitem", { name: "ગુજરાતી" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "gu");
    await expect(page.getByRole("heading", { name: /^ફરી સ્વાગત છે,/, level: 1 })).toBeVisible();
  });

  test("dashboard content has no sidebar overlap at desktop widths", async ({ page }) => {
    await loginAsE2ERole(page, "ADMIN");
    for (const viewport of [
      { width: 360, height: 800 },
      { width: 768, height: 900 },
      { width: 1280, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const noHorizontalScroll = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      );
      expect(noHorizontalScroll).toBe(true);
      if (viewport.width >= 768) {
        const sidebar = await page.getByRole("complementary", { name: "Primary navigation" }).boundingBox();
        const main = await page.getByRole("main").boundingBox();
        expect(sidebar).not.toBeNull();
        expect(main).not.toBeNull();
        if (sidebar && main) expect(main.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width);
      }
    }
  });

  test("expanded and collapsed sidebar preserve the desktop content offset", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsE2ERole(page, "ADMIN");
    const main = page.getByRole("main");
    const collapse = page.getByRole("button", { name: "Collapse sidebar" });
    await expect(collapse).toBeVisible();
    const expandedBox = await main.boundingBox();
    await collapse.click();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    const collapsedBox = await main.boundingBox();
    expect(expandedBox).not.toBeNull();
    expect(collapsedBox).not.toBeNull();
    if (expandedBox && collapsedBox) {
      expect(collapsedBox.x).toBeLessThan(expandedBox.x);
    }
  });

  test("dashboard branch filter is keyboard accessible", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await loginAsE2ERole(page, "ADMIN");
    const branchFilter = page.getByRole("combobox", { name: "Branch" });
    await expect(branchFilter).toBeVisible();
    await branchFilter.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: "All branches" })).toBeVisible();
  });

  test("dashboard ends within 96px of its final content", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await loginAsE2ERole(page, "ADMIN");
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: 1080 });
      const gap = await page.evaluate(() => {
        const content = document.querySelector("main");
        if (!content) return Number.POSITIVE_INFINITY;
        const bottom = content.getBoundingClientRect().bottom + window.scrollY;
        return document.documentElement.scrollHeight - bottom;
      });
      expect(gap).toBeLessThan(96);
    }
  });

  test("system status opens a compact details popover", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsE2ERole(page, "ADMIN");
    const trigger = page.getByRole("button", { name: "System status" });
    await trigger.click();
    await expect(page.getByRole("heading", { name: "System health" })).toBeVisible();
  });

  test("login page remains usable at mobile and desktop widths", async ({ page }) => {
    test.skip(!guardedDatabase, "E2E login layout check requires guarded setup.");
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/login");
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expect(page.getByRole("textbox", { name: /email|work email/i })).toBeVisible();
      const noHorizontalScroll = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      );
      expect(noHorizontalScroll).toBe(true);
    }
  });

  test("all auth route cards fit mobile and desktop viewports", async ({ page }) => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      for (const path of [
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
        "/change-password",
        "/magic-link/confirm",
        "/verify-email",
      ]) {
        await page.goto(path);
        await expect(page.getByRole("main")).toBeVisible();
        const noHorizontalScroll = await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
        );
        expect(noHorizontalScroll).toBe(true);
      }
    }
  });
});

async function expectAxeClean(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}
