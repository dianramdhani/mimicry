import { chromium } from "playwright";

import type { CacheService } from "./cache.js";
import { MimicryError } from "./errors.js";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface ScreenshotOptions {
  storybookUrl?: string;
  screenshotTimeoutMs?: number;
  settleDelayMs?: number;
  viewport?: { width: number; height: number };
}

export class ScreenshotService {
  private readonly storybookUrl: string;
  private readonly timeoutMs: number;
  private readonly settleDelayMs: number;
  private readonly viewport?: { width: number; height: number };

  constructor(
    private readonly cacheService: CacheService,
    options: ScreenshotOptions = {}
  ) {
    this.storybookUrl = options.storybookUrl || "http://localhost:6006";
    this.timeoutMs = options.screenshotTimeoutMs ?? 10000;
    this.settleDelayMs = options.settleDelayMs ?? 300;
    this.viewport = options.viewport;
  }

  async captureStory(
    storyId: string,
    options?: {
      viewport?: { width: number; height: number };
      storybookUrl?: string;
    }
  ): Promise<string> {
    // Build Storybook iframe URL
    const baseUrl = options?.storybookUrl || this.storybookUrl;
    const url = `${baseUrl.replace(/\/$/, "")}/iframe.html?id=${storyId}&viewMode=story`;

    let browser;
    try {
      browser = await chromium.launch({ headless: true });
    } catch (launchErr) {
      throw new MimicryError(
        "SCREENSHOT_FAILED",
        `Failed to launch Playwright browser: ${launchErr instanceof Error ? launchErr.message : String(launchErr)}`
      );
    }

    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(this.timeoutMs);

      const activeViewport = options?.viewport ?? this.viewport;
      if (activeViewport) {
        await page.setViewportSize(activeViewport);
      }

      // Navigate and wait for DOM loaded
      try {
        await page.goto(url, {
          waitUntil: "domcontentloaded",
          timeout: this.timeoutMs
        });
      } catch (gotoErr) {
        throw new MimicryError(
          "STORYBOOK_NOT_REACHABLE",
          `Storybook is not reachable at ${baseUrl}. Please ensure Storybook is running. Detail: ${gotoErr instanceof Error ? gotoErr.message : String(gotoErr)}`
        );
      }

      // Wait for document readyState complete
      await page.waitForFunction(() => document.readyState === "complete");

      // Wait for fonts to load
      await page.evaluate(() => document.fonts.ready);

      // Wait for all img elements under the document to complete loading
      await page.evaluate(async () => {
        const images = Array.from(document.querySelectorAll("img"));
        await Promise.all(
          images.map((img) => {
            if (img.complete) return;
            return new Promise((resolve) => {
              img.addEventListener("load", resolve);
              img.addEventListener("error", resolve);
            });
          })
        );
      });

      // Wait for custom window.__MIMICRY_READY__ if defined
      const hasMimicryHook = await page.evaluate(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        () => typeof (window as any).__MIMICRY_READY__ !== "undefined"
      );
      if (hasMimicryHook) {
        try {
          await page.waitForFunction(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            () => (window as any).__MIMICRY_READY__ === true,
            { timeout: Math.min(5000, this.timeoutMs) }
          );
        } catch {
          // Fallback if ready hook times out
        }
      }

      // Wait for network idle with timeout fallback
      try {
        await page.waitForLoadState("networkidle", {
          timeout: Math.min(2000, this.timeoutMs)
        });
      } catch {
        // Fall back to settle delay if network idle times out
      }

      // Settle delay
      await sleep(this.settleDelayMs);

      // Detect story root in priority order
      const selectors = [
        "#storybook-root",
        "#root",
        '[data-testid="storybook-root"]',
        "body"
      ];
      let selectedSelector = "";
      let elementHandle = null;

      for (const selector of selectors) {
        const handle = await page.$(selector);
        if (handle) {
          selectedSelector = selector;
          elementHandle = handle;
          break;
        }
      }

      if (!elementHandle) {
        throw new MimicryError(
          "STORY_ROOT_NOT_FOUND",
          `Story root element not found. Tried selectors: ${selectors.join(", ")}`
        );
      }

      if (selectedSelector === "body") {
        console.warn(
          `[Mimicry] Warning: falling back to "body" selector for story "${storyId}" screenshot.`
        );
      }

      // Capture element screenshot
      let buffer: Buffer;
      try {
        buffer = (await elementHandle.screenshot({
          timeout: this.timeoutMs
        })) as Buffer;
      } catch (screenshotErr) {
        throw new MimicryError(
          "SCREENSHOT_FAILED",
          `Failed to capture screenshot for selector "${selectedSelector}": ${screenshotErr instanceof Error ? screenshotErr.message : String(screenshotErr)}`
        );
      }

      // Save to cache
      const savedPath = await this.cacheService.writeStoryImage(
        storyId,
        buffer
      );
      return savedPath;
    } finally {
      await browser.close();
    }
  }
}
