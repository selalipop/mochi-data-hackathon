import type { Page } from "puppeteer";
import { BASE_URL } from "./setup";

/**
 * Test user credentials
 */
export const TEST_USER = {
  email: process.env.TEST_USER_EMAIL ?? "test@example.com",
  password: process.env.TEST_USER_PASSWORD ?? "testpassword123",
};

/**
 * Login as the test user via Supabase auth
 */
export async function loginAsTestUser(page: Page) {
  // Navigate to login page
  await page.goto(`${BASE_URL}/auth/login`);

  // Wait for login form
  await page.waitForSelector('[data-testid="email-input"]', { timeout: 10000 });

  // Fill in credentials
  await page.type('[data-testid="email-input"]', TEST_USER.email);
  await page.type('[data-testid="password-input"]', TEST_USER.password);

  // Submit login form
  await page.click('[data-testid="login-button"]');

  // Wait for redirect after login
  await page.waitForNavigation({ waitUntil: "networkidle0" });
}

/**
 * Check if user is logged in
 */
export async function isLoggedIn(page: Page): Promise<boolean> {
  // Check for user avatar or logout button in the UI
  const userIndicator = await page.$('[data-testid="user-avatar"]');
  return userIndicator !== null;
}

/**
 * Logout the current user
 */
export async function logout(page: Page) {
  // Click user menu
  await page.click('[data-testid="user-menu"]');

  // Click logout button
  await page.click('[data-testid="logout-button"]');

  // Wait for redirect to login page
  await page.waitForNavigation({ waitUntil: "networkidle0" });
}

/**
 * Set up authentication cookies directly (faster than UI login)
 * This requires the test user to exist in the database
 */
export async function setAuthCookies(page: Page, accessToken: string, refreshToken: string) {
  const domain = new URL(BASE_URL).hostname;

  await page.setCookie(
    {
      name: "sb-access-token",
      value: accessToken,
      domain,
      path: "/",
    },
    {
      name: "sb-refresh-token",
      value: refreshToken,
      domain,
      path: "/",
    }
  );
}
