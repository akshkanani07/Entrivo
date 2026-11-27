import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

const viewports = [
  { width: 1440, height: 900 },
  { width: 820, height: 1024 },
  { width: 360, height: 800 },
];
const themes = ["light", "dark"] as const;
const publicPages = ["styleguide", "login", "register"] as const;
const pageReadyText = {
  styleguide: "UI style guide",
  login: "Welcome back",
  register: "Create your workplace",
} as const;
const outputDirectory = path.join(process.cwd(), "test-results", "visual");

test.describe("P0 visual captures", () => {
  test.skip(process.env.CAPTURE !== "1", "Set CAPTURE=1 to generate screenshots.");

  test.beforeAll(async () => {
    await mkdir(outputDirectory, { recursive: true });
  });

  test("styleguide and public auth pages across themes and viewports", async ({
    page,
  }) => {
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

    for (const route of publicPages) {
      await page.goto(`/${route}`, { waitUntil: "load" });
      await expect(page.locator("body")).toBeVisible();
      await expect(
        page.getByText(pageReadyText[route], { exact: true })
      ).toBeVisible();
      if (route === "styleguide") {
        await page.waitForFunction(
          () => {
            const cards = Array.from(
              document.querySelectorAll(
                'section[aria-labelledby="styleguide-stat-card"] .ui-card'
              )
            );
            return (
              cards.length === 3 &&
              cards.every((card) => {
                const parent = card.parentElement;
                return (
                  parent !== null &&
                  Number(getComputedStyle(parent).opacity) >= 0.99
                );
              })
            );
          },
          null,
          { timeout: 10000 }
        );
      }
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        if (route === "styleguide") {
          const overflows = await page.evaluate(
            () =>
              document.documentElement.scrollWidth >
              document.documentElement.clientWidth
          );
          expect(overflows).toBe(false);
        }
        for (const theme of themes) {
          await page.evaluate(
            ({ activeTheme, isStyleguide }) => {
              document.documentElement.dataset.theme = activeTheme;
              if (isStyleguide) {
                const toggles = document.querySelectorAll(
                  '[aria-labelledby="styleguide-theme-title"] button'
                );
                toggles[0]?.setAttribute(
                  "aria-pressed",
                  String(activeTheme === "light")
                );
                toggles[1]?.setAttribute(
                  "aria-pressed",
                  String(activeTheme === "dark")
                );
              }
              return document.fonts.ready;
            },
            { activeTheme: theme, isStyleguide: route === "styleguide" }
          );
          await page.waitForTimeout(200);
          const fileName = `${route}-${viewport.width}-${theme}.png`;
          await page.screenshot({
            path: path.join(outputDirectory, fileName),
            fullPage: true,
          });
        }
      }
    }
  });
});
