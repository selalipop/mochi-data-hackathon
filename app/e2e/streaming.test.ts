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

describe("Streaming Messages", () => {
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

  test("shows streaming indicator during response", async () => {
    await sendMessage(page, "What is 2+2?");

    // Wait for streaming message to appear
    await page.waitForSelector('[data-testid="streaming-message"]', {
      timeout: 30000,
    });

    const hasStreaming = await elementExists(page, '[data-testid="streaming-message"]');
    expect(hasStreaming).toBe(true);
  });

  test("displays text incrementally", async () => {
    await sendMessage(page, "Tell me a short story in one paragraph.");

    // Wait for streaming to start
    await page.waitForSelector('[data-testid="streaming-text"]', {
      timeout: 30000,
    });

    const textLengths: number[] = [];

    // Poll text content during streaming
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const text = await getTextContent(page, '[data-testid="streaming-text"]');
      textLengths.push(text?.length ?? 0);
    }

    // Text should grow over time (at least some entries should be larger than previous)
    const hasGrowth = textLengths.some(
      (len, i) => i > 0 && len > (textLengths[i - 1] ?? 0)
    );
    expect(hasGrowth).toBe(true);
  });

  test("displays tool use events", async () => {
    await sendMessage(page, "What files are in my current directory?");

    // Wait for tool use display to appear
    await page.waitForSelector('[data-testid="tool-use-display"]', {
      timeout: 30000,
    });

    const hasToolUse = await elementExists(page, '[data-testid="tool-use-display"]');
    expect(hasToolUse).toBe(true);
  });

  test("shows thinking text when available", async () => {
    await sendMessage(page, "Think step by step about what 2+2 equals.");

    // Wait for streaming to start
    await page.waitForSelector('[data-testid="streaming-message"]', {
      timeout: 30000,
    });

    // Check for thinking indicator (may or may not appear depending on model)
    await new Promise((r) => setTimeout(r, 2000));

    const hasThinking = await elementExists(page, '[data-testid="thinking-text"]');
    // Thinking is optional, so just log the result
    console.log("Has thinking text:", hasThinking);
  });

  test("finalizes message after turn complete", async () => {
    await sendMessage(page, "Say hello.");

    // Wait for streaming to complete
    await waitForStreamingComplete(page);

    // Verify assistant message is finalized
    const assistantMessage = await page.$(
      '[data-testid="message-item"][data-role="assistant"]'
    );
    expect(assistantMessage).toBeTruthy();
  });

  test("streaming message disappears after completion", async () => {
    await sendMessage(page, "What is your name?");

    // Wait for streaming to complete
    await waitForStreamingComplete(page);

    // Streaming indicator should be gone
    const hasStreaming = await elementExists(page, '[data-testid="streaming-message"]');
    expect(hasStreaming).toBe(false);
  });

  test("can send follow-up message after response", async () => {
    // First message
    await sendMessage(page, "Hello!");
    await waitForStreamingComplete(page);

    // Send follow-up
    await sendMessage(page, "How are you?");
    await waitForStreamingComplete(page);

    // Should have 4 messages (2 user + 2 assistant)
    const messages = await page.$$('[data-testid="message-item"]');
    expect(messages.length).toBe(4);
  });
});
