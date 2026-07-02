import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { CacheService } from "../../src/core/cache.js";
import { createMimicryEndpointHandlers } from "../../src/core/routes.js";

const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "mimicry-routes-"));

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
  await fs.mkdir(tmpDir, { recursive: true });
  vi.restoreAllMocks();
});

function buildHandlers(
  overrides: Partial<Parameters<typeof createMimicryEndpointHandlers>[0]> = {}
) {
  const cacheService = new CacheService(path.join(tmpDir, ".mimicry/cache"));
  const registryService = {
    read: vi.fn().mockResolvedValue({ version: 1, stories: {} }),
    linkStory: vi.fn().mockResolvedValue({ storyId: "story-1" }),
    listStories: vi.fn().mockResolvedValue([]),
    getStory: vi.fn(),
    updateStory: vi.fn()
  } as unknown as Parameters<
    typeof createMimicryEndpointHandlers
  >[0]["registryService"];
  const syncService = {
    syncStory: vi.fn().mockResolvedValue({ storyId: "story-1" }),
    syncAll: vi.fn().mockResolvedValue([])
  } as unknown as Parameters<
    typeof createMimicryEndpointHandlers
  >[0]["syncService"];
  const compareService = {
    compareStory: vi
      .fn()
      .mockResolvedValue({ storyId: "story-1", status: "passed" }),
    compareAll: vi.fn().mockResolvedValue({
      mode: "all",
      total: 0,
      passed: 0,
      failed: 0,
      missingCache: 0,
      errors: 0,
      results: []
    })
  } as unknown as Parameters<
    typeof createMimicryEndpointHandlers
  >[0]["compareService"];

  return createMimicryEndpointHandlers({
    cacheService,
    compareService,
    registryService,
    syncService,
    config: {
      storybookUrl: "http://localhost:6006",
      threshold: 98,
      registryPath: ".mimicry/registry.json",
      cacheDir: ".mimicry/cache",
      comparisonMode: "strict-size",
      strictCache: false,
      screenshotTimeoutMs: 10000,
      settleDelayMs: 300
    },
    projectRoot: tmpDir,
    ...overrides
  });
}

describe("endpoint handlers", () => {
  it("validates link requests and can sync after link", async () => {
    const handlers = await buildHandlers();
    const result = await handlers.postLink({
      storyId: "story-1",
      figmaUrl: "https://www.figma.com/file/abc/Example?node-id=1:2",
      sync: true
    });

    expect(result).toMatchObject({
      ok: true,
      data: { ok: true, synced: true }
    });
  });

  it("rejects invalid sync payloads", async () => {
    const handlers = await buildHandlers();
    const result = await handlers.postSync({});

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_ARGUMENT" }
    });
  });

  it("returns a safe error for unsafe asset paths", async () => {
    const handlers = await buildHandlers();
    const result = await handlers.getAsset({ path: "../secret.png" });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_ARGUMENT" }
    });
  });

  it("surfaces Storybook reachability failures with actionable messaging", async () => {
    const handlers = await buildHandlers({
      compareService: {
        compareStory: vi.fn().mockResolvedValue({
          storyId: "story-1",
          status: "error",
          source: "cache",
          error: "Storybook is not reachable at http://localhost:6006."
        }),
        compareAll: vi.fn()
      } as never
    });

    const result = await handlers.postCompare({
      storyId: "story-1",
      storybookUrl: "http://localhost:6006"
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "STORYBOOK_NOT_REACHABLE"
      }
    });
  });

  it("persists compare threshold to the registry when provided", async () => {
    const updateStory = vi.fn().mockResolvedValue({ storyId: "story-1" });
    const handlers = await buildHandlers({
      registryService: {
        read: vi.fn().mockResolvedValue({
          version: 1,
          stories: {
            "story-1": {
              storyId: "story-1",
              figmaUrl: "https://www.figma.com/file/abc/Example?node-id=1:2",
              fileKey: "abc",
              nodeId: "1:2"
            }
          }
        }),
        linkStory: vi.fn(),
        listStories: vi.fn(),
        getStory: vi.fn(),
        updateStory
      } as unknown as Parameters<
        typeof createMimicryEndpointHandlers
      >[0]["registryService"],
      compareService: {
        compareStory: vi.fn().mockResolvedValue({
          storyId: "story-1",
          status: "failed",
          source: "cache",
          similarity: 44.74,
          threshold: 44
        }),
        compareAll: vi.fn()
      } as unknown as Parameters<
        typeof createMimicryEndpointHandlers
      >[0]["compareService"]
    });

    const result = await handlers.postCompare({
      storyId: "story-1",
      threshold: 44,
      storybookUrl: "http://localhost:6006"
    });

    expect(updateStory).toHaveBeenCalledWith("story-1", { threshold: 44 });
    expect(result).toMatchObject({
      ok: true,
      data: {
        ok: true,
        result: {
          threshold: 44
        }
      }
    });
  });

  it("returns cached compare result in status when storyId is provided and cache exists", async () => {
    const mockCompareResult = {
      storyId: "story-1",
      status: "passed",
      source: "cache"
    };
    const handlers = await buildHandlers({
      compareService: {
        getCachedCompare: vi.fn().mockResolvedValue(mockCompareResult),
        compareStory: vi.fn(),
        compareAll: vi.fn()
      } as unknown as Parameters<
        typeof createMimicryEndpointHandlers
      >[0]["compareService"]
    });

    const result = await handlers.getStatus({ storyId: "story-1" });
    expect(result).toMatchObject({
      ok: true,
      data: {
        ok: true,
        compareResult: mockCompareResult
      }
    });
  });
});
