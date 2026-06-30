import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from "vitest";

import { CacheService } from "../../src/core/cache.js";
import { inspectPng } from "../../src/core/png.js";
import { ScreenshotService } from "../../src/core/screenshot.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testDir = path.resolve(__dirname, "../tmp-screenshot-test");
const cacheDir = path.join(testDir, "cache");

function waitForUrl(url: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    function check() {
      http
        .get(url, (res) => {
          if (res.statusCode === 200) {
            resolve();
          } else {
            fallback();
          }
        })
        .on("error", () => {
          fallback();
        });
    }

    function fallback() {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Timeout waiting for URL: ${url}`));
      } else {
        setTimeout(check, 500);
      }
    }

    check();
  });
}

describe("ScreenshotService Integration", () => {
  let storybookProcess: ChildProcess;
  let cacheService: CacheService;
  let screenshotService: ScreenshotService;

  beforeAll(async () => {
    // Start Storybook fixture on port 6009
    storybookProcess = spawn(
      "npx",
      ["storybook", "dev", "-p", "6009", "--ci"],
      {
        cwd: path.resolve(__dirname, "../fixtures/storybook"),
        detached: true,
        stdio: "ignore"
      }
    );

    try {
      await waitForUrl("http://localhost:6009/iframe.html");
    } catch (err) {
      if (storybookProcess.pid) {
        try {
          process.kill(-storybookProcess.pid);
        } catch {
          // ignore
        }
      }
      throw err;
    }
  }, 40000);

  afterAll(async () => {
    if (storybookProcess && storybookProcess.pid) {
      try {
        process.kill(-storybookProcess.pid);
      } catch {
        // ignore
      }
    }
    await fs.rm(testDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
    cacheService = new CacheService(cacheDir);
    screenshotService = new ScreenshotService(cacheService, {
      storybookUrl: "http://localhost:6009"
    });
  });

  afterEach(async () => {
    await fs.rm(cacheDir, { recursive: true, force: true });
  });

  it("should capture static button screenshot", async () => {
    const savedPath = await screenshotService.captureStory(
      "components-button--static"
    );

    expect(savedPath).toContain("story.png");
    await expect(fs.access(savedPath)).resolves.not.toThrow();

    const size = await inspectPng(savedPath);
    expect(size.width).toBeGreaterThan(0);
    expect(size.height).toBeGreaterThan(0);
  });

  it("should capture predictable dimensions screenshot exactly", async () => {
    const customService = new ScreenshotService(cacheService, {
      storybookUrl: "http://localhost:6009",
      viewport: { width: 200, height: 50 }
    });

    const savedPath = await customService.captureStory(
      "components-button--predictable-dimensions"
    );

    expect(savedPath).toContain("story.png");
    await expect(fs.access(savedPath)).resolves.not.toThrow();

    const size = await inspectPng(savedPath);
    expect(size.width).toBe(200);
    expect(size.height).toBe(50);
  });

  it("should capture story with ready hook", async () => {
    const savedPath = await screenshotService.captureStory(
      "components-button--mimicry-ready-hook"
    );

    expect(savedPath).toContain("story.png");
    await expect(fs.access(savedPath)).resolves.not.toThrow();
  });

  it("should throw STORYBOOK_NOT_REACHABLE if storybook port is invalid", async () => {
    const badService = new ScreenshotService(cacheService, {
      storybookUrl: "http://localhost:9999"
    });

    await expect(
      badService.captureStory("components-button--static")
    ).rejects.toThrow(
      expect.objectContaining({
        code: "STORYBOOK_NOT_REACHABLE"
      })
    );
  });
});
