import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { isAllowedE2EDatabaseUrl } from "./e2e-safety";
import { loginAsE2EAdmin } from "./auth";

const authenticatedRoutes = [
  "/", "/visitors", "/visitors/new", "/visitors/e2e-7a-visitor",
  "/invitations", "/invitations/new", "/invitations/group", "/invitations/bulk",
  "/invitations/series", "/invitations/e2e-7a-invitation", "/invitations/e2e-7a-invitation/group",
  "/preregistrations", "/approvals", "/checkin", "/self-checkin/points", "/badge/e2e-7a-visitor",
  "/security", "/muster", "/muster/history", "/muster/points", "/deliveries", "/parking",
  "/meeting-rooms", "/contractors", "/feedback", "/analytics", "/reports", "/notifications",
  "/notifications/email-preview", "/audit-logs", "/integrations", "/settings", "/organization",
  "/employees", "/documents", "/desk/self-checkins",
];

const screenshotRoutes = new Set([
  "/approvals", "/visitors", "/checkin", "/invitations/series", "/invitations/group",
  "/invitations/bulk", "/preregistrations", "/deliveries", "/parking", "/muster",
  "/security", "/reports", "/analytics", "/settings",
]);

const publicRoutes = [
  "/login", "/register", "/forgot-password", "/change-password", "/reset-password",
  "/magic-link/confirm", "/verify-email", "/accept-terms", "/terms", "/privacy",
  "/developers", "/offline", "/forbidden", "/styleguide", "/self-checkin", "/kiosk",
  "/kiosk/pair", "/preregister/theme-audit-invalid", "/pass/theme-audit-invalid",
  "/feedback/theme-audit-invalid", "/feedback/qr/theme-audit-invalid",
  "/feedback/org/theme-audit-invalid", "/desk-display/theme-audit-invalid",
];

const databaseIsGuarded = isAllowedE2EDatabaseUrl(process.env.E2E_DATABASE_URL);
const screenshotDirectory = path.join(process.cwd(), "test-results", "theme-audit");

test("public routes pass color contrast and text-surface checks", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        controller: null,
        register: async () => ({ scope: `${window.location.origin}/` }),
        getRegistration: async () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });
  for (const route of publicRoutes) {
    console.log(`Auditing public route ${route}`);
    await page.goto(route, { waitUntil: "networkidle" });
    await expect(page.locator("body")).toBeVisible();
    await expectReadable(page);
  }
});

async function expectReadable(page: Page): Promise<void> {
  const axe = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);

  const invisibleText = await page.evaluate(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("body *"));
    return elements.flatMap((element) => {
      if (element.children.length > 0 || !element.textContent?.trim()) return [];
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return [];
      const color = getComputedStyle(element).color;
      const activeControl = element.closest<HTMLButtonElement>('button[aria-pressed="true"]');
      const activeSurface = activeControl?.parentElement?.querySelector<HTMLElement>(
        ":scope > span[aria-hidden='true']"
      );
      let surface: HTMLElement | null = element;
      if (activeSurface) surface = activeSurface;
      while (surface && getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") {
        surface = surface.parentElement;
      }
      return surface && color === getComputedStyle(surface).backgroundColor
        ? [`${element.textContent.trim()}: ${color}`]
        : [];
    });
  });
  expect(invisibleText, "Text must not have the same computed color as its surface").toEqual([]);
}

test.describe("R2.5 theme audit", () => {
  test.skip(process.env.E2E !== "1" || !databaseIsGuarded, "Requires E2E=1 and a guarded E2E database.");

  test("dashboard routes pass color contrast and capture required viewports", async ({ page }) => {
    await mkdir(screenshotDirectory, { recursive: true });
    const consoleErrors: string[] = [];
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });

    await loginAsE2EAdmin(page);
    for (const route of authenticatedRoutes) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
      await expectReadable(page);

      if (screenshotRoutes.has(route)) {
        const slug = route.replaceAll("/", "-").replace(/^-/, "") || "dashboard";
        await page.screenshot({ path: path.join(screenshotDirectory, `${slug}-1440.png`), fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
        await expectReadable(page);
        await page.screenshot({ path: path.join(screenshotDirectory, `${slug}-390.png`), fullPage: true });
      }
    }
    expect(consoleErrors, "Runtime and hydration errors").toEqual([]);
  });
});
