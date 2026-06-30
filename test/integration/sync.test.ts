import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CacheService } from "../../src/core/cache.js";
import { FigmaClient } from "../../src/core/figma.js";
import { RegistryService } from "../../src/core/registry.js";
import { SyncService } from "../../src/core/sync.js";
import { pngFixtures } from "../fixtures/png/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testDir = path.resolve(__dirname, "../tmp-sync-test");
const registryPath = path.join(testDir, "registry.json");
const cacheDir = path.join(testDir, "cache");

describe("SyncService Integration", () => {
  let registryService: RegistryService;
  let cacheService: CacheService;
  let mockFigmaClient: FigmaClient;
  let syncService: SyncService;

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
    registryService = new RegistryService(registryPath);
    cacheService = new CacheService(cacheDir);

    mockFigmaClient = new FigmaClient({ token: "test-token" });
    vi.spyOn(mockFigmaClient, "getNodeMetadata").mockResolvedValue({
      name: "Header / Main"
    });

    const fixtureImage = await fs.readFile(pngFixtures.identicalBase.path);
    vi.spyOn(mockFigmaClient, "getNodeImage").mockResolvedValue(fixtureImage);

    syncService = new SyncService(
      registryService,
      cacheService,
      mockFigmaClient
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it("should fail if the story is not linked in registry", async () => {
    await expect(syncService.syncStory("unlinked-story")).rejects.toThrow(
      expect.objectContaining({
        code: "STORY_NOT_LINKED"
      })
    );
  });

  it("should successfully sync a single story, writing cache and updating registry", async () => {
    await registryService.linkStory({
      storyId: "test-story",
      figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    });

    const updated = await syncService.syncStory("test-story");

    expect(updated.nodeName).toBe("Header / Main");
    expect(updated.figmaImagePath).toBe(
      path.relative(process.cwd(), cacheService.getFigmaImagePath("test-story"))
    );
    expect(updated.figmaImageHash).toBeDefined();
    expect(updated.figmaWidth).toBe(pngFixtures.identicalBase.width);
    expect(updated.figmaHeight).toBe(pngFixtures.identicalBase.height);
    expect(updated.lastSyncedAt).toBeDefined();

    const figmaPngPath = cacheService.getFigmaImagePath("test-story");
    await expect(fs.access(figmaPngPath)).resolves.not.toThrow();

    const retrieved = await registryService.getStory("test-story");
    expect(retrieved).toEqual(updated);
  });

  it("should preserve the old cache if sync fails", async () => {
    await registryService.linkStory({
      storyId: "test-story",
      figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    });
    const firstSync = await syncService.syncStory("test-story");
    const originalImagePath = cacheService.getFigmaImagePath("test-story");
    const originalBytes = await fs.readFile(originalImagePath);

    vi.spyOn(mockFigmaClient, "getNodeMetadata").mockRejectedValue(
      new Error("API Down")
    );

    await expect(syncService.syncStory("test-story")).rejects.toThrow(
      "API Down"
    );

    const finalBytes = await fs.readFile(originalImagePath);
    expect(finalBytes).toEqual(originalBytes);

    const retrieved = await registryService.getStory("test-story");
    expect(retrieved?.lastSyncedAt).toBe(firstSync.lastSyncedAt);
  });

  it("should restore the previous cache if registry update fails after replacement", async () => {
    await registryService.linkStory({
      storyId: "test-story",
      figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    });

    const firstSync = await syncService.syncStory("test-story");
    const originalImagePath = cacheService.getFigmaImagePath("test-story");
    const originalBytes = await fs.readFile(originalImagePath);
    const originalUpdateStory =
      registryService.updateStory.bind(registryService);

    vi.spyOn(registryService, "updateStory").mockImplementation(
      async (...args) => {
        if (args[0] === "test-story") {
          throw new Error("Registry write failed");
        }

        return originalUpdateStory(...args);
      }
    );

    await expect(syncService.syncStory("test-story")).rejects.toThrow(
      "Registry write failed"
    );

    const finalBytes = await fs.readFile(originalImagePath);
    expect(finalBytes).toEqual(originalBytes);

    const retrieved = await registryService.getStory("test-story");
    expect(retrieved?.lastSyncedAt).toBe(firstSync.lastSyncedAt);
  });

  it("should preserve the old cache if validation fails before swap", async () => {
    await registryService.linkStory({
      storyId: "test-story",
      figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    });

    const firstSync = await syncService.syncStory("test-story");
    const originalImagePath = cacheService.getFigmaImagePath("test-story");
    const originalBytes = await fs.readFile(originalImagePath);

    vi.spyOn(mockFigmaClient, "getNodeImage").mockResolvedValueOnce(
      Buffer.from("not-a-png")
    );

    await expect(syncService.syncStory("test-story")).rejects.toThrow();

    const finalBytes = await fs.readFile(originalImagePath);
    expect(finalBytes).toEqual(originalBytes);

    const retrieved = await registryService.getStory("test-story");
    expect(retrieved?.lastSyncedAt).toBe(firstSync.lastSyncedAt);
  });

  it("should syncAll serially, continuing on error and returning results", async () => {
    await registryService.linkStory({
      storyId: "story-ok",
      figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=1:1"
    });
    await registryService.linkStory({
      storyId: "story-fail",
      figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=2:2"
    });

    vi.spyOn(mockFigmaClient, "getNodeMetadata").mockImplementation(
      async (fileKey, nodeId) => {
        if (nodeId === "2:2") {
          throw new Error("Figma node 2:2 not found");
        }
        return { name: "Header / Main" };
      }
    );

    const results = await syncService.syncAll();

    expect(results).toHaveLength(2);

    const okResult = results.find((r) => r.storyId === "story-ok");
    expect(okResult?.status).toBe("synced");
    expect(okResult?.mapping?.nodeName).toBe("Header / Main");
    expect(okResult?.error).toBeUndefined();

    const failResult = results.find((r) => r.storyId === "story-fail");
    expect(failResult?.status).toBe("error");
    expect(failResult?.error).toContain("Figma node 2:2 not found");
    expect(failResult?.mapping).toBeUndefined();
  });
});
