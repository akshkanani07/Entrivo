import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

const viewports = [
  { width: 1440, height: 900 },
  { width: 820, height: 1024 },
  { width: 360, height: 800 },
];
const outputDirectory = path.join(process.cwd(), "test-results", "visual");

test.describe("kiosk pairing visual capture", () => {
  test.skip(process.env.CAPTURE !== "1", "Set CAPTURE=1 to generate screenshots.");

  test("captures the fixed-theme pairing page at required widths", async ({ page }) => {
    await mkdir(outputDirectory, { recursive: true });

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto("/kiosk/pair", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { name: "Pair this kiosk", level: 1 })).toBeVisible();
      await expect(page.getByRole("textbox", { name: "8-digit pairing code" })).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasHorizontalOverflow).toBe(false);

      await page.screenshot({
        path: path.join(outputDirectory, `kiosk-pair-${viewport.width}.png`),
        fullPage: true,
      });
    }
  });
});
