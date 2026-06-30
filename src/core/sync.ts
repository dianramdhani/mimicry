import fs from "node:fs/promises";
import path from "node:path";

import type { StoryFigmaMapping, SyncResult } from "../types/index.js";
import type { CacheService } from "./cache.js";
import { MimicryError } from "./errors.js";
import type { FigmaClientLike } from "./figma.js";
import { inspectPng, sha256File } from "./png.js";
import type { RegistryService } from "./registry.js";

export class SyncService {
  constructor(
    private readonly registryService: RegistryService,
    private readonly cacheService: CacheService,
    private readonly figmaClient: FigmaClientLike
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

    const finalPath = this.cacheService.getFigmaImagePath(storyId);
    const storyDir = path.dirname(finalPath);
    const timestamp = `${process.pid}-${Date.now()}`;
    const tempPath = path.join(storyDir, `figma.png.tmp-${timestamp}`);
    const backupPath = `${finalPath}.bak-${timestamp}`;
    let swapped = false;

    await fs.mkdir(storyDir, { recursive: true });
    await fs.writeFile(tempPath, buffer);

    try {
      const hash = await sha256File(tempPath);
      const size = await inspectPng(tempPath);

      const finalExists = await fs
        .access(finalPath)
        .then(() => true)
        .catch(() => false);

      if (finalExists) {
        await fs.rename(finalPath, backupPath);
      }

      await fs.rename(tempPath, finalPath);
      swapped = true;

      const updated = await this.registryService.updateStory(storyId, {
        lastSyncedAt: new Date().toISOString(),
        figmaImagePath: path.relative(process.cwd(), finalPath),
        figmaImageHash: `sha256:${hash}`,
        figmaWidth: size.width,
        figmaHeight: size.height,
        nodeName: metadata.name
      });

      await fs.rm(backupPath, { force: true });
      return updated;
    } catch (error) {
      if (swapped) {
        const finalExists = await fs
          .access(finalPath)
          .then(() => true)
          .catch(() => false);

        if (finalExists) {
          await fs.rm(finalPath, { force: true });
        }

        const backupExists = await fs
          .access(backupPath)
          .then(() => true)
          .catch(() => false);

        if (backupExists) {
          await fs.rename(backupPath, finalPath);
        }
      }

      await fs.rm(tempPath, { force: true });
      throw error;
    }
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
