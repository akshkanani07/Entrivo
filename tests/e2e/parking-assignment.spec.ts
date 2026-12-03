import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { loginAsE2EAdmin } from "./auth";

test("checks in a visitor with a vehicle and assigns a parking slot", async ({ page }) => {
  test.skip(process.env.E2E !== "1", "Run with E2E=1 and a guarded test database.");
  const visitorId = process.env.E2E_VISITOR_ID;
  const invitationId = process.env.E2E_INVITATION_ID;
  if (!visitorId || !invitationId) {
    throw new Error("E2E visitor and invitation were not seeded by Playwright global setup.");
  }

  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await loginAsE2EAdmin(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/parking");
  await page.getByRole("tab", { name: "Arrivals & assignments" }).click();
  await expect(page.getByRole("button", { name: "Vehicle for parking assignment" })).toBeVisible();
  await expect(page.getByText("No parking capacity configured", { exact: true })).toBeVisible();
  const visitPicker = page.getByRole("button", { name: "Visit for parking assignment" });
  await expect(visitPicker).toBeDisabled();
  await expect(page.getByText("Choose a vehicle first to see its active or upcoming visits.")).toBeVisible();
  await expect(page.getByText("Choose a registered vehicle.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Vehicle for parking assignment" }).click();
  await expect(page.getByText("No registered vehicle found.")).toBeVisible();
  await page.keyboard.press("Escape");

  const now = new Date();
  const vehicleResponse = await page.request.post("/api/parking/permits", {
    data: {
      plateNumber: "GJ01QA7829",
      foreignPlate: false,
      type: "CAR",
      visitorId,
      validFrom: now.toISOString(),
      validUntil: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    },
  });
  expect(vehicleResponse.status()).toBe(201);

  const lotResponse = await page.request.post("/api/parking/lots", {
    data: { officeId: "e2e-7a-office", name: "E2E Parking Lot" },
  });
  expect(lotResponse.status()).toBe(201);
  const lotResult = await lotResponse.json();

  const slotsResponse = await page.request.post("/api/parking/slots", {
    data: { lotId: lotResult.data.id, codes: ["A-01"], type: "CAR" },
  });
  expect(slotsResponse.status()).toBe(201);

  const checkinResponse = await page.request.post("/api/visitors/checkin", {
    data: { invitationId, visitorId, consentGiven: true },
  });
  expect(checkinResponse.status()).toBe(200);
  const checkinResult = await checkinResponse.json();
  const arrival = new Date(checkinResult.checkIn.checkInTime);
  const start = new Date(Math.ceil(arrival.getTime() / (15 * 60 * 1000)) * (15 * 60 * 1000));
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  const timeValue = (value: Date) =>
    `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;

  await page.goto("/parking");
  await page.getByRole("tab", { name: "Arrivals & assignments" }).click();
  await expect(page.getByRole("button", { name: "Vehicle for parking assignment" })).toBeVisible();
  await expect(visitPicker).toBeDisabled();
  await page.getByRole("button", { name: "Vehicle for parking assignment" }).click();
  await page.getByRole("option", { name: /GJ01QA7829.*E2E Sample Visitor/ }).click();

  await expect(visitPicker).toBeEnabled();
  await visitPicker.click();
  await page.getByRole("option").filter({ hasText: "E2E Sample Visitor" }).click();

  await page.getByRole("combobox", { name: "Reservation start time" }).click();
  await page.getByRole("option", { name: timeValue(start), exact: true }).click();
  await page.getByRole("combobox", { name: "Reservation end time" }).click();
  await page.getByRole("option", { name: timeValue(end), exact: true }).click();

  const assignButton = page.getByRole("button", { name: "Assign / auto-assign" });
  await expect(assignButton).toBeEnabled();
  await assignButton.click();
  await expect(page.getByText(/Assigned .* in E2E Parking Lot\./)).toBeVisible();

  const screenshotDirectory = join(process.cwd(), "test-results", "parking-assignment");
  mkdirSync(screenshotDirectory, { recursive: true });
  await page.screenshot({ path: join(screenshotDirectory, "parking-assign-1440.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(screenshotDirectory, "parking-assign-390.png"), fullPage: true });
  const fitsMobileViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  );
  expect(fitsMobileViewport).toBe(true);
  expect(consoleErrors).toEqual([]);
});
