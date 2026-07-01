import fs from "node:fs/promises";
import path from "node:path";

import type {
  LinkStoryInput,
  MimicryRegistry,
  StoryFigmaMapping
} from "../types/index.js";
import { MimicryError } from "./errors.js";
import { parseFigmaUrl } from "./parseFigmaUrl.js";

export class RegistryService {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly registryPath: string) {}

  private async runQueued<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn);
    this.queue = next.catch(() => {});
    return next;
  }

  async read(): Promise<MimicryRegistry> {
    return this.runQueued(() => this.internalRead());
  }

  async write(registry: MimicryRegistry): Promise<void> {
    return this.runQueued(() => this.internalWrite(registry));
  }

  private async internalRead(): Promise<MimicryRegistry> {
    try {
      const content = await fs.readFile(this.registryPath, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed.version !== 1 || typeof parsed.stories !== "object") {
        throw new MimicryError(
          "UNEXPECTED_ERROR",
          "Invalid registry format: version must be 1 and stories must be an object"
        );
      }
      return parsed as MimicryRegistry;
    } catch (error) {
      if (error instanceof MimicryError) {
        throw error;
      }
      if (error && (error as NodeJS.ErrnoException).code === "ENOENT") {
        const defaultReg: MimicryRegistry = {
          version: 1,
          stories: {}
        };
        await this.internalWrite(defaultReg);
        return defaultReg;
      }
      throw new MimicryError(
        "UNEXPECTED_ERROR",
        `Malformed registry JSON at ${this.registryPath}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  private async internalWrite(registry: MimicryRegistry): Promise<void> {
    const dir = path.dirname(this.registryPath);
    await fs.mkdir(dir, { recursive: true });

    const tmpPath = `${this.registryPath}.tmp`;
    const jsonString = JSON.stringify(registry, null, 2);

    try {
      await fs.writeFile(tmpPath, jsonString, "utf-8");
      await fs.rename(tmpPath, this.registryPath);
    } catch (error) {
      try {
        await fs.unlink(tmpPath);
      } catch {
        // ignore unlink error
      }
      throw new MimicryError(
        "UNEXPECTED_ERROR",
        `Failed to write registry atomically: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  async getStory(storyId: string): Promise<StoryFigmaMapping | undefined> {
    const registry = await this.read();
    return registry.stories[storyId];
  }

  async listStories(): Promise<StoryFigmaMapping[]> {
    const registry = await this.read();
    return Object.values(registry.stories);
  }

  async linkStory(input: LinkStoryInput): Promise<StoryFigmaMapping> {
    const registry = await this.read();

    if (registry.stories[input.storyId] && !input.force) {
      throw new MimicryError(
        "INVALID_ARGUMENT",
        `Story "${input.storyId}" is already linked. Use force to overwrite.`
      );
    }

    const { fileKey, nodeId } = parseFigmaUrl(input.figmaUrl);

    const mapping: StoryFigmaMapping = {
      storyId: input.storyId,
      figmaUrl: input.figmaUrl,
      fileKey,
      nodeId
    };

    registry.stories[input.storyId] = mapping;
    await this.write(registry);

    return mapping;
  }

  async updateStory(
    storyId: string,
    patch: Partial<StoryFigmaMapping>
  ): Promise<StoryFigmaMapping> {
    const registry = await this.read();
    const existing = registry.stories[storyId];

    if (!existing) {
      throw new MimicryError(
        "STORY_NOT_LINKED",
        `Story "${storyId}" has not been linked to Figma yet.`
      );
    }

    const updated: StoryFigmaMapping = {
      ...existing,
      ...patch,
      storyId
    };

    registry.stories[storyId] = updated;
    await this.write(registry);

    return updated;
  }
}
