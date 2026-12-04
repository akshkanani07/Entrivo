import { expect, type Page } from "@playwright/test";

export type E2ERole = "ADMIN" | "RECEPTIONIST" | "GUARD" | "EMPLOYEE";

export async function loginAsE2ERole(page: Page, role: E2ERole): Promise<void> {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];
  if (!email || !password) {
    throw new Error(`E2E ${role.toLowerCase()} credentials were not seeded by Playwright global setup.`);
  }

  await page.goto("/login");
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
}

export async function loginAsE2EAdmin(page: Page): Promise<void> {
  await loginAsE2ERole(page, "ADMIN");
}
