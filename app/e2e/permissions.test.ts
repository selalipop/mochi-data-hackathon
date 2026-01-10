import { describe, test, expect, beforeAll, afterAll, beforeEach } from "vitest";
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
  getTextContent,
} from "./setup";
import { loginAsTestUser } from "./auth";

describe("Permission Modal", () => {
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

    // Create a new chat
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');
    await page.click('[data-testid="new-chat-button"]');
    await page.waitForNavigation();
    await waitForMachineReady(page);
  });

  test("shows modal when permission required", async () => {
    // Request an action that requires permission (e.g., running a shell command)
    await sendMessage(page, 'Run this command: echo "test"');

    // Wait for permission modal to appear
    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    const hasModal = await elementExists(page, '[data-testid="permission-modal"]');
    expect(hasModal).toBe(true);
  });

  test("displays tool name in modal", async () => {
    await sendMessage(page, 'Run: echo "hello world"');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    const toolName = await getTextContent(page, '[data-testid="permission-tool-name"]');
    expect(toolName).toBeTruthy();
    expect(toolName?.toLowerCase()).toContain("bash");
  });

  test("displays tool input in modal", async () => {
    await sendMessage(page, 'Run: echo "test input"');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    const toolInput = await getTextContent(page, '[data-testid="permission-tool-input"]');
    expect(toolInput).toBeTruthy();
    expect(toolInput).toContain("echo");
  });

  test("shows approve and deny buttons", async () => {
    await sendMessage(page, 'Run: pwd');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    const hasApprove = await elementExists(page, '[data-testid="permission-approve"]');
    const hasDeny = await elementExists(page, '[data-testid="permission-deny"]');

    expect(hasApprove).toBe(true);
    expect(hasDeny).toBe(true);
  });

  test("approving continues execution", async () => {
    await sendMessage(page, 'Run: echo "approved test"');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    // Click approve
    await page.click('[data-testid="permission-approve"]');

    // Modal should close
    await page.waitForSelector('[data-testid="permission-modal"]', {
      hidden: true,
      timeout: 5000,
    });

    // Wait for streaming to complete
    await waitForStreamingComplete(page);

    // Should have an assistant response
    const assistantMessage = await page.$(
      '[data-testid="message-item"][data-role="assistant"]'
    );
    expect(assistantMessage).toBeTruthy();
  });

  test("denying shows denial in response", async () => {
    await sendMessage(page, 'Run: rm -rf /');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    // Click deny
    await page.click('[data-testid="permission-deny"]');

    // If showing deny reason form, confirm deny
    const confirmDeny = await page.$('[data-testid="permission-deny"]');
    if (confirmDeny) {
      const buttonText = await confirmDeny.evaluate((el) => el.textContent);
      if (buttonText?.includes("Confirm")) {
        await page.click('[data-testid="permission-deny"]');
      }
    }

    // Wait for streaming to complete
    await waitForStreamingComplete(page);

    // Should have an assistant response mentioning denial
    const message = await getTextContent(
      page,
      '[data-testid="message-item"][data-role="assistant"]'
    );
    expect(message?.toLowerCase()).toMatch(/denied|permission|refused|cannot/);
  });

  test("can add denial reason", async () => {
    await sendMessage(page, 'Run: sudo rm -rf /');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    // Click deny to show reason form
    await page.click('[data-testid="permission-deny"]');

    // Wait for reason textarea
    await new Promise((r) => setTimeout(r, 500));

    // Check if reason textarea is visible
    const reasonTextarea = await page.$('textarea');
    if (reasonTextarea) {
      // Type a reason
      await reasonTextarea.type("This command is too dangerous");

      // Confirm deny
      await page.click('[data-testid="permission-deny"]');
    }

    await waitForStreamingComplete(page);

    const hasResponse = await elementExists(
      page,
      '[data-testid="message-item"][data-role="assistant"]'
    );
    expect(hasResponse).toBe(true);
  });

  test("modal blocks interaction with chat input", async () => {
    await sendMessage(page, 'Run: ls');

    await page.waitForSelector('[data-testid="permission-modal"]', {
      timeout: 30000,
    });

    // Try to interact with input - it should be blocked/disabled
    const input = await page.$('[data-testid="message-input"]');
    const disabled = await input?.evaluate((el) => el.hasAttribute("disabled"));

    // The modal should be dismissable=false, so the input should be disabled
    expect(disabled).toBe(true);
  });
});
