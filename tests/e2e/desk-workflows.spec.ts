import { expect, test } from "@playwright/test";
import { loginAsE2EAdmin } from "./auth";

test.describe("Desk workflows", () => {
  test("searches and filters the visitor directory", async ({ page }) => {
    const visitorId = process.env.E2E_VISITOR_ID;
    if (!visitorId) throw new Error("E2E visitor was not seeded by Playwright global setup.");

    await loginAsE2EAdmin(page);
    await page.goto("/visitors");

    const search = page.getByRole("searchbox");
    await search.fill("E2E Sample Visitor");
    const visitorName = page.getByRole("button", { name: "E2E Sample Visitor" });
    await expect(visitorName).toBeVisible();
    await expect(page).toHaveURL(/q=E2E\+Sample\+Visitor/);

    await page.goto("/visitors?from=2020-01-01&to=2020-01-01");
    await expect(page.getByText("No visitors match these filters")).toBeVisible();
    await page.getByRole("button", { name: /clear all/i }).click();
    await expect(visitorName).toBeVisible();
  });

  test("checks in a scheduled visitor and checks them out", async ({ page }) => {
    const invitationId = process.env.E2E_INVITATION_ID;
    if (!invitationId) throw new Error("E2E invitation was not seeded by Playwright global setup.");

    let checkinRequestCount = 0;
    let checkoutRequestCount = 0;
    await page.route("**/api/visitors/checkin", async (route) => {
      checkinRequestCount += 1;
      expect(route.request().postDataJSON()).toMatchObject({ invitationId });
      await route.fulfill({
        json: {
          success: true,
          checkIn: {
            id: "e2e-checkin-record",
            badgeNumber: "E2E-B-104",
            checkInTime: new Date().toISOString(),
            visitor: {
              name: "E2E Sample Visitor",
              company: "E2E Sample Company",
              visitorTypeName: "E2E Guest",
              badgeColor: "hsl(var(--primary))",
            },
            host: { name: "E2E Employee", office: "E2E Reception" },
          },
        },
      });
    });
    await page.route("**/api/visitors/checkout", async (route) => {
      checkoutRequestCount += 1;
      expect(route.request().postDataJSON()).toMatchObject({ badgeNumber: "E2E-B-104" });
      await route.fulfill({
        json: {
          success: true,
          data: {
            visitorName: "E2E Sample Visitor",
            badgeNumber: "E2E-B-104",
            durationFormatted: "1 minute",
          },
        },
      });
    });

    await loginAsE2EAdmin(page);
    await page.goto("/checkin");
    const visitorCard = page.locator("article").filter({ hasText: "E2E Sample Visitor" });
    await expect(visitorCard).toBeVisible();
    await visitorCard.getByRole("button", { name: /check in/i }).click();
    await expect(page.getByRole("heading", { name: /check-in complete/i })).toBeVisible();
    await expect(page.getByText("E2E-B-104")).toBeVisible();
    expect(checkinRequestCount).toBe(1);

    await page.getByRole("button", { name: /return to desk/i }).click();
    await page.getByRole("tab", { name: /check out/i }).click();
    const activeVisitorRow = page.getByRole("row").filter({ hasText: "E2E-B-104" });
    await expect(activeVisitorRow).toBeVisible();
    await activeVisitorRow.getByRole("button", { name: /check out visitor/i }).click();
    await expect(page.getByRole("status")).toContainText("E2E Sample Visitor");
    expect(checkoutRequestCount).toBe(1);
  });

  test("completes walk-in registration through the host-approval request", async ({ page }) => {
    let submittedBody: Record<string, unknown> | undefined;
    await page.route("**/api/visitors/walkin", async (route) => {
      submittedBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          success: true,
          approvalRequired: true,
          invitation: {
            visitor: { name: "E2E Walk-in Visitor" },
            host: { name: "E2E Employee" },
            passUrl: "/pass/e2e-walkin-pass",
          },
        },
      });
    });

    await loginAsE2EAdmin(page);
    await page.goto("/visitors/new");
    await page.locator("#walkin-name").fill("E2E Walk-in Visitor");
    await page.locator("#walkin-phone").fill("5550100199");
    await page.getByRole("button", { name: /continue to host and purpose/i }).click();
    await page.getByRole("button", { name: /continue to photo and agreement/i }).click();
    await page.getByRole("button", { name: /request approval/i }).click();

    await expect(page.getByRole("heading", { name: /host approval requested/i })).toBeVisible();
    await expect.poll(() => submittedBody).toMatchObject({
      name: "E2E Walk-in Visitor",
      phone: "5550100199",
      consentGiven: true,
    });
  });
});
