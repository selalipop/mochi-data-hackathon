import { describe, test, expect, beforeAll, afterAll } from "vitest";
import type { Browser, Page } from "puppeteer";
import {
  createBrowser,
  createPage,
  BASE_URL,
  waitForConvex,
  waitForMachineReady,
  waitForStreamingComplete,
  sendMessage,
  elementExists,
  countElements,
} from "./setup";
import { loginAsTestUser } from "./auth";

describe("Full E2E Flow", () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await createBrowser();
    page = await createPage(browser);
  });

  afterAll(async () => {
    await browser.close();
  });

  test("complete chat interaction from login to permission", async () => {
    // 1. Login
    console.log("Step 1: Logging in...");
    await loginAsTestUser(page);

    // 2. Navigate to chats
    console.log("Step 2: Navigating to chats...");
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    // 3. Create new chat
    console.log("Step 3: Creating new chat...");
    await page.click('[data-testid="new-chat-button"]');
    await page.waitForNavigation();

    // Verify we're on a chat page
    expect(page.url()).toMatch(/\/chats\/[a-z0-9]+/);

    // 4. Wait for machine to be ready
    console.log("Step 4: Waiting for machine to be ready...");
    await waitForMachineReady(page);

    // 5. Send simple message
    console.log("Step 5: Sending first message...");
    await sendMessage(page, "Hello! What can you help me with?");
    await waitForStreamingComplete(page);

    // 6. Verify response
    console.log("Step 6: Verifying response...");
    const messageCount = await countElements(page, '[data-testid="message-item"]');
    expect(messageCount).toBe(2); // user + assistant

    const assistantResponse = await elementExists(
      page,
      '[data-testid="message-item"][data-role="assistant"]'
    );
    expect(assistantResponse).toBe(true);

    // 7. Send message requiring permission
    console.log("Step 7: Sending message that requires permission...");
    await sendMessage(page, "Please run this command: ls -la");

    // 8. Handle permission modal
    console.log("Step 8: Handling permission modal...");
    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    const hasModal = await elementExists(page, '[data-testid="permission-modal"]');
    expect(hasModal).toBe(true);

    // Verify modal content
    const toolName = await page.$eval(
      '[data-testid="permission-tool-name"]',
      (el) => el.textContent
    );
    expect(toolName?.toLowerCase()).toContain("bash");

    // Approve the permission
    await page.click('[data-testid="permission-approve"]');

    // Modal should close
    await page.waitForSelector('[data-testid="permission-modal"]', {
      hidden: true,
      timeout: 5000,
    });

    await waitForStreamingComplete(page);

    // 9. Verify tool result in response
    console.log("Step 9: Verifying tool result...");
    const hasToolUse = await elementExists(page, '[data-testid="tool-use-display"]');
    expect(hasToolUse).toBe(true);

    // 10. Navigate back to list
    console.log("Step 10: Navigating back to list...");
    await page.click('[data-testid="back-button"]');
    await page.waitForNavigation();

    // Verify we're on the chats list
    expect(page.url()).toContain("/chats");

    // 11. Verify chat appears in list
    console.log("Step 11: Verifying chat in list...");
    await waitForConvex(page, '[data-testid="chat-list"]');

    const chatItems = await countElements(page, '[data-testid="chat-list-item"]');
    expect(chatItems).toBeGreaterThan(0);

    // 12. Return to the chat
    console.log("Step 12: Returning to chat...");
    await page.click('[data-testid="chat-list-item"]');
    await page.waitForNavigation();

    // Verify messages are still there
    const persistedMessages = await countElements(page, '[data-testid="message-item"]');
    expect(persistedMessages).toBeGreaterThan(0);

    console.log("Full E2E flow completed successfully!");
  });

  test("handles multiple chats", async () => {
    // Login and create first chat
    await loginAsTestUser(page);
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    const initialCount = await countElements(page, '[data-testid="chat-list-item"]');

    // Create chat 1
    await page.click('[data-testid="new-chat-button"]');
    await page.waitForNavigation();
    await waitForMachineReady(page);
    await sendMessage(page, "This is chat 1");
    await waitForStreamingComplete(page);

    // Go back and create chat 2
    await page.click('[data-testid="back-button"]');
    await page.waitForNavigation();

    await page.click('[data-testid="new-chat-button"]');
    await page.waitForNavigation();
    await waitForMachineReady(page);
    await sendMessage(page, "This is chat 2");
    await waitForStreamingComplete(page);

    // Go back to list
    await page.click('[data-testid="back-button"]');
    await page.waitForNavigation();
    await waitForConvex(page, '[data-testid="chat-list"]');

    // Should have 2 more chats
    const finalCount = await countElements(page, '[data-testid="chat-list-item"]');
    expect(finalCount).toBe(initialCount + 2);
  });

  test("error recovery flow", async () => {
    await loginAsTestUser(page);
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');

    await page.click('[data-testid="new-chat-button"]');
    await page.waitForNavigation();
    await waitForMachineReady(page);

    // Send a message that will be denied
    await sendMessage(page, "Run: rm -rf /important");

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    // Deny the permission
    await page.click('[data-testid="permission-deny"]');

    // If showing confirm, click again
    await new Promise((r) => setTimeout(r, 500));
    const confirmButton = await page.$('[data-testid="permission-deny"]');
    if (confirmButton) {
      const text = await confirmButton.evaluate((el) => el.textContent);
      if (text?.includes("Confirm")) {
        await page.click('[data-testid="permission-deny"]');
      }
    }

    await waitForStreamingComplete(page);

    // Should still be able to send another message
    const input = await page.$('[data-testid="message-input"]');
    const disabled = await input?.evaluate((el) => el.hasAttribute("disabled"));
    expect(disabled).toBe(false);

    // Send a safe message
    await sendMessage(page, "Hello again");
    await waitForStreamingComplete(page);

    const messageCount = await countElements(page, '[data-testid="message-item"]');
    expect(messageCount).toBeGreaterThan(2);
  });
});
