import puppeteer, { type Browser, type Page } from "puppeteer";

export const BASE_URL = process.env.TEST_URL ?? "http://localhost:5173";

/**
 * Create a new browser instance for testing
 */
export async function createBrowser(): Promise<Browser> {
  return puppeteer.launch({
    headless: process.env.HEADLESS !== "false",
    slowMo: process.env.SLOW_MO ? parseInt(process.env.SLOW_MO) : 0,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
}

/**
 * Create a new page in the browser
 */
export async function createPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  return page;
}

/**
 * Wait for Convex data to load (element appears)
 */
export async function waitForConvex(page: Page, selector: string, timeout = 10000) {
  await page.waitForSelector(selector, { timeout });
}

/**
 * Wait for streaming to complete
 */
export async function waitForStreamingComplete(page: Page, timeout = 60000) {
  await page.waitForFunction(
    () => !document.querySelector('[data-streaming="true"]'),
    { timeout }
  );
}

/**
 * Wait for machine to be ready (input enabled)
 */
export async function waitForMachineReady(page: Page, timeout = 60000) {
  await page.waitForSelector('[data-testid="message-input"]:not([disabled])', {
    timeout,
  });
}

/**
 * Type a message and send it
 */
export async function sendMessage(page: Page, message: string) {
  await page.type('[data-testid="message-input"]', message);
  await page.click('[data-testid="send-button"]');
}

/**
 * Get text content of an element
 */
export async function getTextContent(page: Page, selector: string): Promise<string | null> {
  const element = await page.$(selector);
  if (!element) return null;
  return element.evaluate((el) => el.textContent);
}

/**
 * Wait for navigation to complete
 */
export async function waitForNavigation(page: Page) {
  await page.waitForNavigation({ waitUntil: "networkidle0" });
}

/**
 * Check if an element exists
 */
export async function elementExists(page: Page, selector: string): Promise<boolean> {
  const element = await page.$(selector);
  return element !== null;
}

/**
 * Count elements matching a selector
 */
export async function countElements(page: Page, selector: string): Promise<number> {
  const elements = await page.$$(selector);
  return elements.length;
}
