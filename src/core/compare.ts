import path from "node:path";

import type { CompareAllResult, CompareResult } from "../types/index.js";
import type { CacheService } from "./cache.js";
import type { ResolvedMimicryConfig } from "./config.js";
import { resolveThreshold } from "./config.js";
import { computeDiff } from "./diff.js";
import { MimicryError } from "./errors.js";
import { generateHeatmap } from "./heatmap.js";
import { normalizeImageSize } from "./imageNormalization.js";
import { inspectPng } from "./png.js";
import type { RegistryService } from "./registry.js";
import type { ScreenshotService } from "./screenshot.js";

export class CompareService {
  constructor(
    private readonly registryService: RegistryService,
    private readonly cacheService: CacheService,
    private readonly screenshotService: ScreenshotService,
    private readonly config: ResolvedMimicryConfig
  ) {}

  async compareStory(
    storyId: string,
    options?: { threshold?: number; storybookUrl?: string }
  ): Promise<CompareResult> {
    const mapping = await this.registryService.getStory(storyId);
    if (!mapping) {
      throw new MimicryError(
        "STORY_NOT_LINKED",
        `Story "${storyId}" has not been linked to Figma yet.`
      );
    }

    const strictCache = this.config.strictCache ?? false;

    if (strictCache) {
      try {
        await this.cacheService.validateStrictCache(mapping);
      } catch (err) {
        const code = err instanceof MimicryError ? err.code : undefined;
        const isMissing = code?.startsWith("MISSING_CACHE");
        return {
          storyId,
          status: isMissing ? "missing-cache" : "error",
          source: "cache",
          error: err instanceof Error ? err.message : String(err)
        };
      }
    } else {
      const hasFigma = await this.cacheService.hasFigmaImage(storyId);
      if (!hasFigma) {
        return {
          storyId,
          status: "missing-cache",
          source: "cache",
          error: `Figma cache is missing for story "${storyId}".`
        };
      }
    }

    try {
      // Resolve paths
      const figmaPngPath = this.cacheService.getFigmaImagePath(storyId);
      const storyPngPath = this.cacheService.getStoryImagePath(storyId);
      const diffPngPath = this.cacheService.getDiffImagePath(storyId);
      const heatmapPngPath = this.cacheService.getHeatmapImagePath(storyId);

      // Resolve viewport
      const viewport =
        mapping.figmaWidth && mapping.figmaHeight
          ? { width: mapping.figmaWidth, height: mapping.figmaHeight }
          : this.config.viewport;

      // Capture story screenshot
      await this.screenshotService.captureStory(storyId, {
        viewport,
        storybookUrl: options?.storybookUrl
      });

      // Resolve threshold
      const threshold = resolveThreshold({
        cliThreshold: options?.threshold,
        story: mapping,
        config: this.config
      });

      // Normalize size
      const comparisonMode = this.config.comparisonMode ?? "strict-size";
      await normalizeImageSize(figmaPngPath, storyPngPath, comparisonMode);

      // Generate diff
      const diffResult = await computeDiff(
        figmaPngPath,
        storyPngPath,
        diffPngPath,
        {
          threshold: 0.1
        }
      );

      // Generate heatmap
      await generateHeatmap(figmaPngPath, storyPngPath, heatmapPngPath);

      // Determine pass/fail
      const passed = diffResult.similarity >= threshold;
      const status = passed ? "passed" : "failed";

      const figmaSize = await inspectPng(figmaPngPath);
      const storySize = await inspectPng(storyPngPath);

      return {
        storyId,
        status,
        passed,
        similarity: diffResult.similarity,
        threshold,
        source: "cache",
        figmaImage: path.relative(process.cwd(), figmaPngPath),
        storyImage: path.relative(process.cwd(), storyPngPath),
        diffImage: path.relative(process.cwd(), diffPngPath),
        heatmapImage: path.relative(process.cwd(), heatmapPngPath),
        totalPixels: diffResult.totalPixels,
        diffPixels: diffResult.diffPixels,
        figmaSize,
        storySize
      };
    } catch (error) {
      return {
        storyId,
        status: "error",
        source: "cache",
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  async compareAll(options?: {
    threshold?: number;
    storybookUrl?: string;
  }): Promise<CompareAllResult> {
    const stories = await this.registryService.listStories();
    const results: CompareResult[] = [];

    for (const story of stories) {
      const result = await this.compareStory(story.storyId, options);
      results.push(result);
    }

    const total = results.length;
    const passed = results.filter((r) => r.status === "passed").length;
    const failed = results.filter((r) => r.status === "failed").length;
    const missingCache = results.filter(
      (r) => r.status === "missing-cache"
    ).length;
    const errors = results.filter((r) => r.status === "error").length;

    return {
      mode: "all",
      total,
      passed,
      failed,
      missingCache,
      errors,
      results
    };
  }

  async getCachedCompare(
    storyId: string,
    options?: { threshold?: number }
  ): Promise<CompareResult | undefined> {
    const mapping = await this.registryService.getStory(storyId);
    if (!mapping) {
      return undefined;
    }

    const hasFigma = await this.cacheService.hasFigmaImage(storyId);
    const hasStory = await this.cacheService.hasStoryImage(storyId);
    if (!hasFigma || !hasStory) {
      return undefined;
    }

    try {
      const figmaPngPath = this.cacheService.getFigmaImagePath(storyId);
      const storyPngPath = this.cacheService.getStoryImagePath(storyId);
      const diffPngPath = this.cacheService.getDiffImagePath(storyId);
      const heatmapPngPath = this.cacheService.getHeatmapImagePath(storyId);

      const threshold = resolveThreshold({
        cliThreshold: options?.threshold,
        story: mapping,
        config: this.config
      });

      // ponytail: compute diff and inspect dimensions using fast local files
      const diffResult = await computeDiff(
        figmaPngPath,
        storyPngPath,
        diffPngPath,
        {
          threshold: 0.1
        }
      );

      const passed = diffResult.similarity >= threshold;
      const status = passed ? "passed" : "failed";

      const figmaSize = await inspectPng(figmaPngPath);
      const storySize = await inspectPng(storyPngPath);

      return {
        storyId,
        status,
        passed,
        similarity: diffResult.similarity,
        threshold,
        source: "cache",
        figmaImage: path.relative(process.cwd(), figmaPngPath),
        storyImage: path.relative(process.cwd(), storyPngPath),
        diffImage: path.relative(process.cwd(), diffPngPath),
        heatmapImage: path.relative(process.cwd(), heatmapPngPath),
        totalPixels: diffResult.totalPixels,
        diffPixels: diffResult.diffPixels,
        figmaSize,
        storySize
      };
    } catch {
      return undefined;
    }
  }
}
