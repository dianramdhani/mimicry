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

import { runCli } from "../../src/cli.js";
import { CacheService } from "../../src/core/cache.js";
import { CompareService } from "../../src/core/compare.js";
import { RegistryService } from "../../src/core/registry.js";
import { ScreenshotService } from "../../src/core/screenshot.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testDir = path.resolve(__dirname, "../tmp-compare-test");
const registryPath = path.join(testDir, "registry.json");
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

describe("CompareService Integration", () => {
  let storybookProcess: ChildProcess;
  let registryService: RegistryService;
  let cacheService: CacheService;
  let screenshotService: ScreenshotService;
  let cwd: string;

  beforeAll(async () => {
    // Start Storybook fixture on port 6010
    storybookProcess = spawn(
      "npm",
      ["run", "storybook", "--", "-p", "6010", "--ci"],
      {
        cwd: path.resolve(__dirname, "../fixtures/storybook"),
        detached: true,
        stdio: "ignore"
      }
    );

    try {
      await waitForUrl("http://localhost:6010/iframe.html");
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
    cwd = process.cwd();
    await fs.mkdir(testDir, { recursive: true });
    process.chdir(testDir);
    registryService = new RegistryService(registryPath);
    cacheService = new CacheService(cacheDir);
    screenshotService = new ScreenshotService(cacheService, {
      storybookUrl: "http://localhost:6010"
    });
  });

  afterEach(async () => {
    process.chdir(cwd);
    await fs.rm(registryPath, { force: true });
    await fs.rm(cacheDir, { recursive: true, force: true });
  });

  it("throws STORY_NOT_LINKED if story is not linked", async () => {
    const compareService = new CompareService(
      registryService,
      cacheService,
      screenshotService,
      {
        storybookUrl: "http://localhost:6010",
        threshold: 98,
        registryPath,
        cacheDir,
        comparisonMode: "strict-size",
        strictCache: false,
        screenshotTimeoutMs: 10000,
        settleDelayMs: 300
      }
    );

    await expect(
      compareService.compareStory("components-button--static")
    ).rejects.toThrow(
      expect.objectContaining({
        code: "STORY_NOT_LINKED"
      })
    );
  });

  it("returns missing-cache if figma cache image is not present", async () => {
    await registryService.linkStory({
      storyId: "components-button--static",
      figmaUrl: "https://www.figma.com/file/abcdef/Test?node-id=1:2"
    });

    const compareService = new CompareService(
      registryService,
      cacheService,
      screenshotService,
      {
        storybookUrl: "http://localhost:6010",
        threshold: 98,
        registryPath,
        cacheDir,
        comparisonMode: "strict-size",
        strictCache: false,
        screenshotTimeoutMs: 10000,
        settleDelayMs: 300
      }
    );

    const result = await compareService.compareStory(
      "components-button--static"
    );
    expect(result.status).toBe("missing-cache");
    expect(result.error).toContain("Figma cache is missing");
  }, 25000);

  it("performs full comparison and calculates similarity, diff, and heatmap correctly", async () => {
    const storyId = "components-button--predictable-dimensions";

    // 1. Link story
    await registryService.linkStory({
      storyId,
      figmaUrl: "https://www.figma.com/file/abcdef/Test?node-id=1:2"
    });

    // 2. Setup mock figma cache matching size of screenshot (200x50)
    const storyCacheDir = cacheService.getStoryCacheDir(storyId);
    await fs.mkdir(storyCacheDir, { recursive: true });

    const figmaPngPath = cacheService.getFigmaImagePath(storyId);
    const storyPngPath = await screenshotService.captureStory(storyId, {
      viewport: { width: 200, height: 50 }
    });
    await fs.copyFile(storyPngPath, figmaPngPath);

    // Update registry info
    await registryService.updateStory(storyId, {
      figmaImagePath: path.relative(process.cwd(), figmaPngPath),
      figmaImageHash: "sha256:mockhash",
      figmaWidth: 200,
      figmaHeight: 50
    });

    const compareService = new CompareService(
      registryService,
      cacheService,
      screenshotService,
      {
        storybookUrl: "http://localhost:6010",
        threshold: 98,
        registryPath,
        cacheDir,
        comparisonMode: "strict-size",
        strictCache: false,
        screenshotTimeoutMs: 10000,
        settleDelayMs: 300
      }
    );

    const result = await compareService.compareStory(storyId);

    expect(result.status).toBe("passed");
    expect(result.passed).toBe(true);
    expect(result.similarity).toBe(100);
    expect(result.diffPixels).toBe(0);
    expect(result.figmaSize).toEqual({ width: 200, height: 50 });
    expect(result.storySize).toEqual({ width: 200, height: 50 });

    const persistedRegistry = JSON.parse(
      await fs.readFile(registryPath, "utf-8")
    ) as {
      stories: Record<
        string,
        {
          threshold?: number;
          lastCompare?: {
            comparedAt: string;
            status: string;
            similarity?: number;
            passed?: boolean;
            threshold?: number;
          };
        }
      >;
    };
    expect(persistedRegistry.stories[storyId].threshold).toBe(98);
    expect(persistedRegistry.stories[storyId].lastCompare).toMatchObject({
      status: "passed",
      similarity: 100,
      passed: true,
      threshold: 98
    });

    const diffPath = cacheService.getDiffImagePath(storyId);
    const heatmapPath = cacheService.getHeatmapImagePath(storyId);
    await expect(fs.access(diffPath)).resolves.not.toThrow();
    await expect(fs.access(heatmapPath)).resolves.not.toThrow();
  }, 25000);

  it("handles compareAll correctly and aggregates results", async () => {
    // Link two stories, one with cache, one without
    const storyId1 = "components-button--predictable-dimensions";
    const storyId2 = "components-button--static";

    await registryService.linkStory({
      storyId: storyId1,
      figmaUrl: "https://www.figma.com/file/abcdef/Test?node-id=1:2"
    });
    await registryService.linkStory({
      storyId: storyId2,
      figmaUrl: "https://www.figma.com/file/abcdef/Test?node-id=1:3"
    });

    // Populate mock figma cache for storyId1
    const figmaPngPath = cacheService.getFigmaImagePath(storyId1);
    await fs.mkdir(cacheService.getStoryCacheDir(storyId1), {
      recursive: true
    });
    const storyPngPath = await screenshotService.captureStory(storyId1, {
      viewport: { width: 200, height: 50 }
    });
    await fs.copyFile(storyPngPath, figmaPngPath);

    await registryService.updateStory(storyId1, {
      figmaImagePath: path.relative(process.cwd(), figmaPngPath),
      figmaImageHash: "sha256:mockhash",
      figmaWidth: 200,
      figmaHeight: 50
    });

    const compareService = new CompareService(
      registryService,
      cacheService,
      screenshotService,
      {
        storybookUrl: "http://localhost:6010",
        threshold: 98,
        registryPath,
        cacheDir,
        comparisonMode: "strict-size",
        strictCache: false,
        screenshotTimeoutMs: 10000,
        settleDelayMs: 300
      }
    );

    const allResult = await compareService.compareAll();

    expect(allResult.mode).toBe("all");
    expect(allResult.total).toBe(2);
    expect(allResult.passed).toBe(1);
    expect(allResult.missingCache).toBe(1);
    expect(allResult.results).toHaveLength(2);
  }, 25000);

  it("runs compare from the CLI and writes out JSON", async () => {
    const storyId = "components-button--predictable-dimensions";

    await runCli([
      "link",
      "--story-id",
      storyId,
      "--figma-url",
      "https://www.figma.com/file/abcdef/Test?node-id=1:2"
    ]);

    const cliCacheService = new CacheService(
      path.join(testDir, ".mimicry/cache")
    );
    const storyCacheDir = cliCacheService.getStoryCacheDir(storyId);
    await fs.mkdir(storyCacheDir, { recursive: true });
    const figmaPngPath = cliCacheService.getFigmaImagePath(storyId);
    const storyPngPath = await screenshotService.captureStory(storyId, {
      viewport: { width: 200, height: 50 }
    });
    await fs.copyFile(storyPngPath, figmaPngPath);

    const cliRegistryService = new RegistryService(
      path.join(testDir, ".mimicry/registry.json")
    );
    await cliRegistryService.updateStory(storyId, {
      figmaImagePath: path.relative(process.cwd(), figmaPngPath),
      figmaImageHash: "sha256:mockhash",
      figmaWidth: 200,
      figmaHeight: 50
    });

    const outPath = path.join(testDir, "compare-result.json");
    const code = await runCli([
      "compare",
      "--story-id",
      storyId,
      "--storybook-url",
      "http://localhost:6010",
      "--out",
      outPath
    ]);

    expect(code).toBe(0);
    const written = JSON.parse(await fs.readFile(outPath, "utf-8"));
    expect(written.status).toBe("passed");
  }, 25000);
});
