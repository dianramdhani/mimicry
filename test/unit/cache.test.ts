import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CacheService,
  resolveSafeAssetPath,
  sanitizeStoryId
} from "../../src/core/cache.js";
import { MimicryError } from "../../src/core/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tempCacheDir = path.join(__dirname, "../../node_modules/.tmp-cache");

describe("CacheService", () => {
  let service: CacheService;

  beforeEach(async () => {
    await fs.mkdir(tempCacheDir, { recursive: true });
    service = new CacheService(tempCacheDir);
  });

  afterEach(async () => {
    try {
      await fs.rm(tempCacheDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  describe("sanitizeStoryId", () => {
    it("should sanitize unsafe characters into underscores", () => {
      expect(sanitizeStoryId("components/button--primary")).toBe(
        "components_button--primary"
      );
      expect(sanitizeStoryId("header:main-layout")).toBe("header_main-layout");
    });

    it("should preserve safe characters", () => {
      expect(sanitizeStoryId("button-primary_123")).toBe("button-primary_123");
    });
  });

  describe("Path Resolution", () => {
    it("should resolve proper file paths per story", () => {
      const storyId = "components/button--primary";
      const expectedDir = path.join(tempCacheDir, "components_button--primary");

      expect(service.getStoryCacheDir(storyId)).toBe(expectedDir);
      expect(service.getFigmaImagePath(storyId)).toBe(
        path.join(expectedDir, "figma.png")
      );
      expect(service.getStoryImagePath(storyId)).toBe(
        path.join(expectedDir, "story.png")
      );
      expect(service.getDiffImagePath(storyId)).toBe(
        path.join(expectedDir, "diff.png")
      );
      expect(service.getHeatmapImagePath(storyId)).toBe(
        path.join(expectedDir, "heatmap.png")
      );
    });
  });

  describe("Image Writing and Existence Checks", () => {
    it("should return false if figma image is missing, and true when written", async () => {
      const storyId = "btn-test";
      expect(await service.hasFigmaImage(storyId)).toBe(false);

      const buffer = Buffer.from("dummy-png-content");
      const targetPath = await service.writeFigmaImage(storyId, buffer);

      expect(targetPath).toBe(service.getFigmaImagePath(storyId));
      expect(await service.hasFigmaImage(storyId)).toBe(true);

      const content = await fs.readFile(targetPath, "utf-8");
      expect(content).toBe("dummy-png-content");
    });

    it("should write other image types correctly", async () => {
      const storyId = "btn-test";
      const buffer = Buffer.from("dummy-content");

      const storyPath = await service.writeStoryImage(storyId, buffer);
      const diffPath = await service.writeDiffImage(storyId, buffer);
      const heatmapPath = await service.writeHeatmapImage(storyId, buffer);

      expect(storyPath).toBe(service.getStoryImagePath(storyId));
      expect(diffPath).toBe(service.getDiffImagePath(storyId));
      expect(heatmapPath).toBe(service.getHeatmapImagePath(storyId));
    });
  });

  describe("Cache Cleaning", () => {
    it("should clean cache for a single story", async () => {
      const storyId = "btn-test";
      await service.writeFigmaImage(storyId, Buffer.from("data"));
      expect(await service.hasFigmaImage(storyId)).toBe(true);

      await service.cleanStory(storyId);
      expect(await service.hasFigmaImage(storyId)).toBe(false);
    });

    it("should clean all cache", async () => {
      await service.writeFigmaImage("story-1", Buffer.from("data"));
      await service.writeFigmaImage("story-2", Buffer.from("data"));

      await service.cleanAll();

      const cacheExists = await fs
        .stat(tempCacheDir)
        .then(() => true)
        .catch(() => false);
      expect(cacheExists).toBe(false);
    });
  });

  describe("resolveSafeAssetPath", () => {
    it("should resolve valid paths inside cache directory", () => {
      const resolved = resolveSafeAssetPath(tempCacheDir, "btn-test/figma.png");
      expect(resolved).toBe(path.join(tempCacheDir, "btn-test/figma.png"));
    });

    it("should throw MimicryError when path is absolute", () => {
      expect(() =>
        resolveSafeAssetPath(tempCacheDir, "/absolute/path/figma.png")
      ).toThrowError(
        new MimicryError(
          "INVALID_ARGUMENT",
          "Invalid asset path: absolute paths are not allowed"
        )
      );
    });

    it("should throw MimicryError when directory traversal is detected", () => {
      expect(() =>
        resolveSafeAssetPath(tempCacheDir, "../traversal/figma.png")
      ).toThrowError(
        new MimicryError(
          "INVALID_ARGUMENT",
          "Invalid asset path: directory traversal detected"
        )
      );
    });

    it("should throw MimicryError when filename is not whitelisted", () => {
      expect(() =>
        resolveSafeAssetPath(tempCacheDir, "btn-test/unauthorized.txt")
      ).toThrowError(
        new MimicryError(
          "INVALID_ARGUMENT",
          'Invalid asset name: "unauthorized.txt". Only figma.png, story.png, diff.png, and heatmap.png are allowed.'
        )
      );
    });
  });
});
