import { describe, test, expect, beforeAll, afterAll, beforeEach } from "vitest";
import type { Browser, Page } from "puppeteer";
import {
  createBrowser,
  createPage,
  BASE_URL,
  waitForConvex,
  elementExists,
  countElements,
} from "./setup";
import { loginAsTestUser } from "./auth";

describe("Chat List", () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await createBrowser();
  });

  afterAll(async () => {
    await browser.close();
  });

  beforeEach(async () => {
    page = await createPage(browser);
    await loginAsTestUser(page);
  });

  test("displays empty state for new user", async () => {
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    const hasEmptyState = await elementExists(page, '[data-testid="empty-state"]');
    expect(hasEmptyState).toBe(true);
  });

  test("creates new chat and shows in list", async () => {
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    // Get initial count
    const initialCount = await countElements(page, '[data-testid="chat-list-item"]');

    // Click new chat button
    await page.click('[data-testid="new-chat-button"]');

    // Wait for navigation to new chat
    await page.waitForNavigation();

    // Navigate back to list
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    // Verify chat appears in list
    const newCount = await countElements(page, '[data-testid="chat-list-item"]');
    expect(newCount).toBeGreaterThan(initialCount);
  });

  test("displays chat title in list", async () => {
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    // Check for chat items
    const items = await page.$$('[data-testid="chat-list-item"]');
    const firstItem = items[0];
    if (firstItem) {
      const title = await firstItem.$eval(
        '[data-testid="chat-title"]',
        (el) => el.textContent
      );
      expect(title).toBeTruthy();
    }
  });

  test("navigates to chat on click", async () => {
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    // Ensure at least one chat exists
    const items = await page.$$('[data-testid="chat-list-item"]');
    if (items.length === 0) {
      // Create a chat first
      await page.click('[data-testid="new-chat-button"]');
      await page.waitForNavigation();
      await page.goto(`${BASE_URL}/chats`);
      await waitForConvex(page, '[data-testid="chat-list-item"]');
    }

    // Click on first chat
    await page.click('[data-testid="chat-list-item"]');
    await page.waitForNavigation();

    // Verify URL changed to chat page
    expect(page.url()).toMatch(/\/chats\/[a-z0-9]+/);
  });

  test("shows back button to home", async () => {
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    // Check for back button/link
    const backLink = await page.$('a[href="/"]');
    expect(backLink).toBeTruthy();
  });
});
