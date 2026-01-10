import { describe, test, expect, beforeAll, afterAll, beforeEach } from "vitest";
import type { Browser, Page } from "puppeteer";
import {
  createBrowser,
  createPage,
  BASE_URL,
  waitForConvex,
  waitForMachineReady,
  sendMessage,
  elementExists,
  getTextContent,
} from "./setup";
import { loginAsTestUser } from "./auth";

describe("Chat View", () => {
  let browser: Browser;
  let page: Page;
  let chatId: string;

  beforeAll(async () => {
    browser = await createBrowser();
  });

  afterAll(async () => {
    await browser.close();
  });

  beforeEach(async () => {
    page = await createPage(browser);
    await loginAsTestUser(page);

    // Create a new chat for each test
    await page.goto(`${BASE_URL}/chats`);
    await waitForConvex(page, '[data-testid="chat-list"]');
    await page.click('[data-testid="new-chat-button"]');
    await page.waitForNavigation();

    // Extract chat ID from URL
    const url = page.url();
    const match = url.match(/\/chats\/([a-z0-9]+)/);
    if (match?.[1]) {
      chatId = match[1];
    }
  });

  test("displays chat header with title", async () => {
    await waitForConvex(page, '[data-testid="chat-header"]');

    const header = await elementExists(page, '[data-testid="chat-header"]');
    expect(header).toBe(true);

    const title = await getTextContent(page, '[data-testid="chat-title"]');
    expect(title).toBeTruthy();
  });

  test("displays machine status while provisioning", async () => {
    // New chat should show machine status
    const hasStatus = await elementExists(page, '[data-testid="machine-status"]');
    expect(hasStatus).toBe(true);
  });

  test("enables input when machine is ready", async () => {
    // Wait for machine to be ready (may take time to provision)
    await waitForMachineReady(page);

    const input = await page.$('[data-testid="message-input"]');
    expect(input).toBeTruthy();

    const disabled = await input?.evaluate((el) => el.hasAttribute("disabled"));
    expect(disabled).toBe(false);
  });

  test("sends message and displays in list", async () => {
    await waitForMachineReady(page);

    // Send a message
    await sendMessage(page, "Hello, agent!");

    // Wait for user message to appear
    await page.waitForSelector('[data-testid="message-item"][data-role="user"]');

    const userMessage = await getTextContent(
      page,
      '[data-testid="message-item"][data-role="user"]'
    );
    expect(userMessage).toContain("Hello, agent!");
  });

  test("shows back button to chat list", async () => {
    await waitForConvex(page, '[data-testid="chat-header"]');

    const backButton = await elementExists(page, '[data-testid="back-button"]');
    expect(backButton).toBe(true);
  });

  test("navigates back to chat list on back button click", async () => {
    await waitForConvex(page, '[data-testid="chat-header"]');

    await page.click('[data-testid="back-button"]');
    await page.waitForNavigation();

    expect(page.url()).toContain("/chats");
    expect(page.url()).not.toContain(chatId);
  });

  test("shows empty message list for new chat", async () => {
    await waitForConvex(page, '[data-testid="message-list"]');

    const messages = await page.$$('[data-testid="message-item"]');
    expect(messages.length).toBe(0);
  });

  test("disables send button when input is empty", async () => {
    await waitForMachineReady(page);

    const sendButton = await page.$('[data-testid="send-button"]');
    const disabled = await sendButton?.evaluate((el) => el.hasAttribute("disabled"));
    expect(disabled).toBe(true);
  });

  test("enables send button when input has text", async () => {
    await waitForMachineReady(page);

    await page.type('[data-testid="message-input"]', "Test message");

    const sendButton = await page.$('[data-testid="send-button"]');
    const disabled = await sendButton?.evaluate((el) => el.hasAttribute("disabled"));
    expect(disabled).toBe(false);
  });
});
