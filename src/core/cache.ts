import fs from "node:fs/promises";
import path from "node:path";

import type { StoryFigmaMapping } from "../types/index.js";
import { MimicryError } from "./errors.js";
import { inspectPng, sha256File } from "./png.js";

export function sanitizeStoryId(storyId: string): string {
  return storyId.replace(/[^a-zA-Z0-9-_]/g, "_");
}

export function resolveSafeAssetPath(
  cacheDir: string,
  requestedPath: string
): string {
  if (path.isAbsolute(requestedPath)) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Invalid asset path: absolute paths are not allowed"
    );
  }

  const resolved = path.resolve(cacheDir, requestedPath);
  const root = path.resolve(cacheDir);

  if (!resolved.startsWith(root)) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Invalid asset path: directory traversal detected"
    );
  }

  const basename = path.basename(resolved);
  const whitelist = ["figma.png", "story.png", "diff.png", "heatmap.png"];

  if (!whitelist.includes(basename)) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      `Invalid asset name: "${basename}". Only figma.png, story.png, diff.png, and heatmap.png are allowed.`
    );
  }

  return resolved;
}

function normalizeSha256(value: string): string {
  return value.startsWith("sha256:") ? value.slice("sha256:".length) : value;
}

export class CacheService {
  constructor(private readonly cacheDir: string) {}

  getStoryCacheDir(storyId: string): string {
    return path.join(this.cacheDir, sanitizeStoryId(storyId));
  }

  getFigmaImagePath(storyId: string): string {
    return path.join(this.getStoryCacheDir(storyId), "figma.png");
  }

  getStoryImagePath(storyId: string): string {
    return path.join(this.getStoryCacheDir(storyId), "story.png");
  }

  getDiffImagePath(storyId: string): string {
    return path.join(this.getStoryCacheDir(storyId), "diff.png");
  }

  getHeatmapImagePath(storyId: string): string {
    return path.join(this.getStoryCacheDir(storyId), "heatmap.png");
  }

  async hasFigmaImage(storyId: string): Promise<boolean> {
    const figmaPath = this.getFigmaImagePath(storyId);
    try {
      await fs.access(figmaPath);
      return true;
    } catch {
      return false;
    }
  }

  async validateStrictCache(mapping: StoryFigmaMapping): Promise<void> {
    if (!mapping.figmaImagePath) {
      throw new MimicryError(
        "MISSING_CACHE_PATH",
        `Story "${mapping.storyId}" is missing figmaImagePath in registry`
      );
    }

    const resolvedPath = path.isAbsolute(mapping.figmaImagePath)
      ? mapping.figmaImagePath
      : path.resolve(mapping.figmaImagePath);

    try {
      await fs.access(resolvedPath);
    } catch {
      throw new MimicryError(
        "MISSING_CACHE_FILE",
        `Story "${mapping.storyId}" is missing cached Figma image at ${mapping.figmaImagePath}`
      );
    }

    if (mapping.figmaImageHash) {
      const actualHash = await sha256File(resolvedPath);
      if (actualHash !== normalizeSha256(mapping.figmaImageHash)) {
        throw new MimicryError(
          "CACHE_HASH_MISMATCH",
          `Story "${mapping.storyId}" cache hash mismatch: expected ${mapping.figmaImageHash}, got ${actualHash}`
        );
      }
    }

    if (
      typeof mapping.figmaWidth === "number" &&
      typeof mapping.figmaHeight === "number"
    ) {
      const size = await inspectPng(resolvedPath);
      if (
        size.width !== mapping.figmaWidth ||
        size.height !== mapping.figmaHeight
      ) {
        throw new MimicryError(
          "CACHE_DIMENSION_MISMATCH",
          `Story "${mapping.storyId}" cache dimensions mismatch: expected ${mapping.figmaWidth}x${mapping.figmaHeight}, got ${size.width}x${size.height}`
        );
      }
    }
  }

  private async writeImage(
    storyId: string,
    filename: string,
    buffer: Buffer
  ): Promise<string> {
    const storyDir = this.getStoryCacheDir(storyId);
    await fs.mkdir(storyDir, { recursive: true });

    const targetPath = path.join(storyDir, filename);
    await fs.writeFile(targetPath, buffer);
    return targetPath;
  }

  async writeFigmaImage(storyId: string, buffer: Buffer): Promise<string> {
    return this.writeImage(storyId, "figma.png", buffer);
  }

  async writeStoryImage(storyId: string, buffer: Buffer): Promise<string> {
    return this.writeImage(storyId, "story.png", buffer);
  }

  async writeDiffImage(storyId: string, buffer: Buffer): Promise<string> {
    return this.writeImage(storyId, "diff.png", buffer);
  }

  async writeHeatmapImage(storyId: string, buffer: Buffer): Promise<string> {
    return this.writeImage(storyId, "heatmap.png", buffer);
  }

  async cleanStory(storyId: string): Promise<void> {
    const storyDir = this.getStoryCacheDir(storyId);
    try {
      await fs.rm(storyDir, { recursive: true, force: true });
    } catch (error) {
      throw new MimicryError(
        "UNEXPECTED_ERROR",
        `Failed to clean story cache for "${storyId}": ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  async cleanAll(): Promise<void> {
    try {
      await fs.rm(this.cacheDir, { recursive: true, force: true });
    } catch (error) {
      throw new MimicryError(
        "UNEXPECTED_ERROR",
        `Failed to clean all cache: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}
