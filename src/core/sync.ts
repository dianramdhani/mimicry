import path from "node:path";

import type { StoryFigmaMapping, SyncResult } from "../types/index.js";
import type { CacheService } from "./cache.js";
import { MimicryError } from "./errors.js";
import type { FigmaClient } from "./figma.js";
import { inspectPng, sha256File } from "./png.js";
import type { RegistryService } from "./registry.js";

export class SyncService {
  constructor(
    private readonly registryService: RegistryService,
    private readonly cacheService: CacheService,
    private readonly figmaClient: FigmaClient
  ) {}

  async syncStory(storyId: string): Promise<StoryFigmaMapping> {
    const mapping = await this.registryService.getStory(storyId);
    if (!mapping) {
      throw new MimicryError(
        "STORY_NOT_LINKED",
        `Story "${storyId}" has not been linked to Figma yet.`
      );
    }

    // Fetch node metadata to get the name
    const metadata = await this.figmaClient.getNodeMetadata(
      mapping.fileKey,
      mapping.nodeId
    );

    // Fetch design PNG image
    const buffer = await this.figmaClient.getNodeImage(
      mapping.fileKey,
      mapping.nodeId
    );

    // Write PNG buffer to cache (returns absolute path)
    const absolutePath = await this.cacheService.writeFigmaImage(
      storyId,
      buffer
    );

    // Normalize path to be relative to the process working directory (root)
    const relativePath = path.relative(process.cwd(), absolutePath);

    // Calculate SHA-256 and inspect dimensions
    const hash = await sha256File(absolutePath);
    const size = await inspectPng(absolutePath);

    // Update story mapping metadata in registry
    const updated = await this.registryService.updateStory(storyId, {
      lastSyncedAt: new Date().toISOString(),
      figmaImagePath: relativePath,
      figmaImageHash: `sha256:${hash}`,
      figmaWidth: size.width,
      figmaHeight: size.height,
      nodeName: metadata.name
    });

    return updated;
  }

  async syncAll(): Promise<SyncResult[]> {
    const stories = await this.registryService.listStories();
    const results: SyncResult[] = [];

    for (const story of stories) {
      try {
        const updated = await this.syncStory(story.storyId);
        results.push({
          storyId: story.storyId,
          status: "synced",
          mapping: updated
        });
      } catch (error) {
        results.push({
          storyId: story.storyId,
          status: "error",
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return results;
  }
}
